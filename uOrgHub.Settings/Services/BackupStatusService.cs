using System.Globalization;
using Microsoft.Extensions.Configuration;
using uOrgHub.Settings.DTOs;

namespace uOrgHub.Settings.Services;

public interface IBackupStatusService
{
    Task<BackupStatusDto> GetStatusAsync(CancellationToken ct = default);
}

/// <summary>
/// Reads the state of the nightly backup (deploy/backup/backup.sh) for Settings → Backups.
///
/// The backup runs on the host, outside the app, so there is no table to query: the host's
/// backup folder is mounted read-only into the API container (deploy/docker-compose.yml) and this
/// reads the two small files backup.sh keeps there — history.log (one tab-separated line per run)
/// and backup-info.env (schedule + retention). It never touches the archives themselves.
/// </summary>
public class BackupStatusService(IConfiguration configuration) : IBackupStatusService
{
    private const int MaxRuns = 100;

    /// <summary>A nightly job is late once its last good run is older than a day plus this slack.</summary>
    private static readonly TimeSpan OverdueAfter = TimeSpan.FromHours(26);

    private string Directory => configuration["Backups:Directory"] ?? "/app/backups";

    public async Task<BackupStatusDto> GetStatusAsync(CancellationToken ct = default)
    {
        var historyPath = Path.Combine(Directory, "history.log");
        var infoPath = Path.Combine(Directory, "backup-info.env");

        if (!File.Exists(historyPath) && !File.Exists(infoPath))
            return new BackupStatusDto(BackupHealth.NotConfigured,
                "Nightly backups are not set up for this instance (no backup folder is visible to the server).",
                null, null, null, null, null, null, false, null, null, null, []);

        var info = File.Exists(infoPath) ? ParseInfo(await File.ReadAllLinesAsync(infoPath, ct)) : [];
        var runs = File.Exists(historyPath)
            ? (await File.ReadAllLinesAsync(historyPath, ct))
                .Skip(1) // header
                .Select(ParseRun)
                .OfType<BackupRunDto>()
                .Reverse()
                .Take(MaxRuns)
                .ToList()
            : [];

        var lastRun = runs.FirstOrDefault();
        var lastOk = runs.FirstOrDefault(r => r.Status == "OK");
        var (health, message) = Assess(lastRun, lastOk, DateTimeOffset.UtcNow);

        var time = info.GetValueOrDefault("BACKUP_TIME");
        var zone = info.GetValueOrDefault("BACKUP_TZ");
        var offsite = info.GetValueOrDefault("REMOTE_ENABLED") == "true";

        return new BackupStatusDto(
            health, message,
            info.GetValueOrDefault("INSTANCE"),
            time, string.IsNullOrEmpty(zone) ? null : zone,
            NextRun(time, zone, DateTimeOffset.UtcNow),
            ParseInt(info.GetValueOrDefault("RETENTION_DAYS")),
            ParseInt(info.GetValueOrDefault("LOCAL_RETENTION_DAYS")),
            offsite,
            offsite ? info.GetValueOrDefault("REMOTE_HOST") : null,
            lastRun, lastOk, runs);
    }

    public static (string Health, string Message) Assess(BackupRunDto? lastRun, BackupRunDto? lastOk, DateTimeOffset now)
    {
        if (lastRun is null)
            return (BackupHealth.NoRunsYet, "Backups are set up, but none has run yet.");

        var when = lastRun.StartedAt?.ToString("d MMM yyyy HH:mm", CultureInfo.InvariantCulture) ?? "the last run";
        if (lastRun.Status != "OK")
            return (BackupHealth.Failed, lastRun.Status == "PARTIAL"
                ? $"The backup of {when} was saved on the server, but copying it to the backup server failed."
                : $"The backup of {when} failed: {lastRun.Message}.");

        if (lastOk?.FinishedAt is { } finished && now - finished > OverdueAfter)
            return (BackupHealth.Overdue,
                $"No backup has completed since {finished.ToString("d MMM yyyy HH:mm", CultureInfo.InvariantCulture)}.");

        return (BackupHealth.Healthy, "The last backup completed and was copied off-site.");
    }

    /// <summary>
    /// Columns (backup.sh HISTORY_HEADER): started, finished, status, archive, size, db_dump,
    /// upload_files, remote, pruned_local, pruned_remote, sha256, message.
    /// </summary>
    public static BackupRunDto? ParseRun(string line)
    {
        var c = line.Split('\t');
        if (c.Length < 12) return null;

        var started = ParseTime(c[0]);
        var finished = ParseTime(c[1]);
        var duration = started is { } s && finished is { } f ? (int?)(f - s).TotalSeconds : null;

        return new BackupRunDto(started, finished, duration, c[2], c[3], c[4], c[5],
            ParseInt(c[6]), c[7], ParseInt(c[8]) ?? 0, ParseInt(c[9]) ?? 0, c[10], c[11]);
    }

    /// <summary>"2026-12-18 23:00:04 +06:00" (backup.sh writes <c>date '+%F %T %:z'</c>).</summary>
    private static DateTimeOffset? ParseTime(string value) =>
        DateTimeOffset.TryParseExact(value.Trim(), "yyyy-MM-dd HH:mm:ss zzz", CultureInfo.InvariantCulture,
            DateTimeStyles.None, out var t) ? t : null;

    private static int? ParseInt(string? value) =>
        int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var n) ? n : null;

    private static Dictionary<string, string> ParseInfo(IEnumerable<string> lines) =>
        lines.Select(l => l.Split('=', 2))
             .Where(p => p.Length == 2 && p[0].Length > 0 && !p[0].StartsWith('#'))
             .GroupBy(p => p[0].Trim())
             .ToDictionary(g => g.Key, g => g.Last()[1].Trim());

    /// <summary>The next daily "HH:mm" in the given IANA zone (server zone when unset), after <paramref name="now"/>.</summary>
    public static DateTimeOffset? NextRun(string? time, string? zoneId, DateTimeOffset now)
    {
        if (!TimeOnly.TryParseExact(time, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var at))
            return null;

        TimeZoneInfo zone;
        try { zone = string.IsNullOrEmpty(zoneId) ? TimeZoneInfo.Local : TimeZoneInfo.FindSystemTimeZoneById(zoneId); }
        catch (Exception e) when (e is TimeZoneNotFoundException or InvalidTimeZoneException) { return null; }

        var localNow = TimeZoneInfo.ConvertTime(now, zone);
        for (var day = 0; day <= 1; day++)
        {
            var candidate = DateOnly.FromDateTime(localNow.DateTime).AddDays(day).ToDateTime(at);
            var runAt = new DateTimeOffset(candidate, zone.GetUtcOffset(candidate));
            if (runAt > now) return runAt;
        }
        return null;
    }
}
