using System.Text.Json;
using System.Text.Json.Serialization;

namespace uOrgHub.Shared.Json;

/// <summary>
/// Writes every <see cref="DateTime"/> in API responses as UTC, with the trailing "Z".
///
/// Times are stored in UTC (DateTime.UtcNow everywhere), but Npgsql's legacy timestamp mode reads
/// them back with Kind = Unspecified, which System.Text.Json writes without any offset
/// ("2026-12-26T09:21:17"). A browser parses such a string as its own local time, so every
/// timestamp showed six hours early in Bangladesh. Marking them UTC fixes it for every screen at
/// once. Date-only values are stored as midnight UTC and still land on the same calendar day in
/// any zone east of UTC.
///
/// Reading is unchanged: a request value keeps whatever the client sent (a "Z" time arrives as
/// UTC, a bare "yyyy-mm-dd" date as Unspecified midnight), exactly as before this converter.
/// Also applies to <c>DateTime?</c>: System.Text.Json uses a type's converter for its nullable.
/// </summary>
public sealed class UtcDateTimeJsonConverter : JsonConverter<DateTime>
{
    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        => reader.GetDateTime();

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options)
        => writer.WriteStringValue(value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc),
        });
}
