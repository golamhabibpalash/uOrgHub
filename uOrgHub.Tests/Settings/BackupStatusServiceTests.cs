using FluentAssertions;
using Microsoft.Extensions.Configuration;
using uOrgHub.Settings.DTOs;
using uOrgHub.Settings.Services;

namespace uOrgHub.Tests.Settings;

public class BackupStatusServiceTests : IDisposable
{
    private const string Header =
        "started\tfinished\tstatus\tarchive\tsize\tdb_dump\tupload_files\tremote\tpruned_local\tpruned_remote\tsha256\tmessage";

    private readonly string _dir = Path.Combine(Path.GetTempPath(), "uorghub-backup-test-" + Guid.NewGuid().ToString("N"));

    public BackupStatusServiceTests() => Directory.CreateDirectory(_dir);
    public void Dispose() => Directory.Delete(_dir, recursive: true);

    private BackupStatusService Service() => new(new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?> { ["Backups:Directory"] = _dir })
        .Build());

    private static string Line(string started, string finished, string status, string message = "local + 10.0.0.2") =>
        $"{started}\t{finished}\t{status}\tcfelbd-dev_x.tar\t8.5MB\t7.5MB\t13\tok\t1\t2\t553829b1acc923e3\t{message}";

    [Fact]
    public void ParseRun_reads_every_column_of_a_history_line()
    {
        var run = BackupStatusService.ParseRun(Line("2026-12-18 23:00:04 +06:00", "2026-12-18 23:00:39 +06:00", "OK"))!;

        run.StartedAt.Should().Be(new DateTimeOffset(2026, 12, 18, 23, 0, 4, TimeSpan.FromHours(6)));
        run.DurationSeconds.Should().Be(35);
        run.Status.Should().Be("OK");
        run.Size.Should().Be("8.5MB");
        run.UploadFiles.Should().Be(13);
        run.PrunedLocal.Should().Be(1);
        run.PrunedOffsite.Should().Be(2);
        run.Message.Should().Be("local + 10.0.0.2");
    }

    [Fact]
    public void ParseRun_ignores_a_truncated_line() =>
        BackupStatusService.ParseRun("2026-12-18 23:00:04 +06:00\tOK").Should().BeNull();

    [Fact]
    public async Task No_backup_folder_means_not_configured()
    {
        Directory.Delete(_dir);
        var status = await Service().GetStatusAsync();
        status.Health.Should().Be(BackupHealth.NotConfigured);
        Directory.CreateDirectory(_dir); // for Dispose
    }

    [Fact]
    public async Task Newest_run_comes_first_and_a_failed_last_run_is_reported()
    {
        await File.WriteAllLinesAsync(Path.Combine(_dir, "history.log"), [
            Header,
            Line("2026-12-17 23:00:00 +06:00", "2026-12-17 23:00:30 +06:00", "OK"),
            Line("2026-12-18 23:00:00 +06:00", "2026-12-18 23:00:30 +06:00", "FAILED", "failed during: database dump"),
        ]);
        await File.WriteAllLinesAsync(Path.Combine(_dir, "backup-info.env"), [
            "INSTANCE=cfelbd-dev", "BACKUP_TIME=23:00", "BACKUP_TZ=Asia/Dhaka",
            "RETENTION_DAYS=7", "LOCAL_RETENTION_DAYS=2", "REMOTE_ENABLED=true", "REMOTE_HOST=10.0.0.2",
        ]);

        var status = await Service().GetStatusAsync();

        status.Runs.Select(r => r.Status).Should().Equal("FAILED", "OK");
        status.Health.Should().Be(BackupHealth.Failed);
        status.Message.Should().Contain("database dump");
        status.LastSuccessfulRun!.StartedAt!.Value.Day.Should().Be(17);
        status.RetentionDays.Should().Be(7);
        status.OffsiteHost.Should().Be("10.0.0.2");
        status.ScheduleTimeZone.Should().Be("Asia/Dhaka");
        status.NextRunAt.Should().NotBeNull();
    }

    [Fact]
    public void A_good_run_older_than_a_day_and_a_bit_is_overdue()
    {
        var ok = BackupStatusService.ParseRun(Line("2026-12-16 23:00:00 +06:00", "2026-12-16 23:00:30 +06:00", "OK"))!;

        BackupStatusService.Assess(ok, ok, new DateTimeOffset(2026, 12, 17, 23, 30, 0, TimeSpan.FromHours(6)))
            .Health.Should().Be(BackupHealth.Healthy);
        BackupStatusService.Assess(ok, ok, new DateTimeOffset(2026, 12, 18, 2, 0, 0, TimeSpan.FromHours(6)))
            .Health.Should().Be(BackupHealth.Overdue);
    }

    [Fact]
    public void Partial_run_is_reported_as_failed() =>
        BackupStatusService.Assess(
                BackupStatusService.ParseRun(Line("2026-12-18 23:00:00 +06:00", "2026-12-18 23:01:00 +06:00", "PARTIAL"))!,
                null, DateTimeOffset.UtcNow)
            .Health.Should().Be(BackupHealth.Failed);

    [Theory]
    [InlineData("2026-12-18T16:00:00Z", "2026-12-18T17:00:00Z")] // 22:00 Dhaka → tonight 23:00
    [InlineData("2026-12-18T17:30:00Z", "2026-12-19T17:00:00Z")] // 23:30 Dhaka → tomorrow
    public void NextRun_is_the_next_23_00_in_the_backup_time_zone(string now, string expected) =>
        BackupStatusService.NextRun("23:00", "Asia/Dhaka", DateTimeOffset.Parse(now))
            .Should().Be(DateTimeOffset.Parse(expected));

    [Fact]
    public void NextRun_is_null_for_an_unreadable_schedule() =>
        BackupStatusService.NextRun("11pm", "Asia/Dhaka", DateTimeOffset.UtcNow).Should().BeNull();
}
