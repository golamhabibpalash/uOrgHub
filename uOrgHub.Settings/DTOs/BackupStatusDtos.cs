namespace uOrgHub.Settings.DTOs;

/// <summary>
/// Health of the nightly backup, worst first: Failed (last run did not finish OK), Overdue (no
/// good backup within a day and a bit), NoRunsYet, NotConfigured (no backup folder visible to the
/// API), Healthy.
/// </summary>
public static class BackupHealth
{
    public const string Healthy = "Healthy";
    public const string Overdue = "Overdue";
    public const string Failed = "Failed";
    public const string NoRunsYet = "NoRunsYet";
    public const string NotConfigured = "NotConfigured";
}

public record BackupStatusDto(
    string Health,
    string Message,
    string? Instance,
    string? ScheduleTime,
    string? ScheduleTimeZone,
    DateTimeOffset? NextRunAt,
    int? RetentionDays,
    int? LocalRetentionDays,
    bool OffsiteEnabled,
    string? OffsiteHost,
    BackupRunDto? LastRun,
    BackupRunDto? LastSuccessfulRun,
    List<BackupRunDto> Runs);

/// <summary>One line of backup.sh's history.log. Sizes are already human-readable ("8.5MB").</summary>
public record BackupRunDto(
    DateTimeOffset? StartedAt,
    DateTimeOffset? FinishedAt,
    int? DurationSeconds,
    string Status,
    string Archive,
    string Size,
    string DbDumpSize,
    int? UploadFiles,
    string Offsite,
    int PrunedLocal,
    int PrunedOffsite,
    string Checksum,
    string Message);
