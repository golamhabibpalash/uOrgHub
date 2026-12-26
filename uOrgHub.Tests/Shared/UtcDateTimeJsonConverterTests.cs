using System.Text.Json;
using FluentAssertions;
using uOrgHub.Shared.Json;

namespace uOrgHub.Tests.Shared;

public class UtcDateTimeJsonConverterTests
{
    private static readonly JsonSerializerOptions Options = new() { Converters = { new UtcDateTimeJsonConverter() } };

    private record Row(DateTime At, DateTime? Maybe);

    [Fact]
    public void A_time_read_from_the_database_is_sent_marked_as_UTC()
    {
        // Npgsql legacy mode hands back stored UTC times with Kind = Unspecified.
        var stored = new DateTime(2026, 12, 26, 9, 21, 17, DateTimeKind.Unspecified);

        JsonSerializer.Serialize(stored, Options).Should().Be("\"2026-12-26T09:21:17Z\"");
    }

    [Fact]
    public void Utc_and_nullable_values_are_written_with_the_Z_and_null_stays_null()
    {
        var json = JsonSerializer.Serialize(
            new Row(new DateTime(2026, 12, 26, 0, 0, 0, DateTimeKind.Utc), null), Options);

        json.Should().Be("{\"At\":\"2026-12-26T00:00:00Z\",\"Maybe\":null}");

        JsonSerializer.Serialize(new Row(default, new DateTime(2026, 1, 2, 3, 4, 5)), Options)
            .Should().Contain("\"Maybe\":\"2026-01-02T03:04:05Z\"");
    }

    [Fact]
    public void A_local_time_is_converted_to_UTC_before_writing()
    {
        var local = new DateTime(2026, 12, 26, 15, 21, 0, DateTimeKind.Local);
        var expected = local.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss") + "Z";

        JsonSerializer.Serialize(local, Options).Should().Be($"\"{expected}\"");
    }

    [Fact]
    public void Reading_keeps_what_the_client_sent()
    {
        var date = JsonSerializer.Deserialize<DateTime>("\"2026-12-26\"", Options);
        date.Should().Be(new DateTime(2026, 12, 26));
        date.Kind.Should().Be(DateTimeKind.Unspecified);

        var utc = JsonSerializer.Deserialize<DateTime>("\"2026-12-26T09:21:00Z\"", Options);
        utc.Kind.Should().Be(DateTimeKind.Utc);
        utc.Hour.Should().Be(9);
    }
}
