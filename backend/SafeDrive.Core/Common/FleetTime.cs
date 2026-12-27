using System.Globalization;

namespace SafeDrive.Core.Common;

/// <summary>
/// Times written into notification texts. The database and the API keep UTC and the pages show the browser's
/// local time, but a sentence inside a notification cannot change by itself, so it uses the fleet's time zone,
/// the same one the recurring jobs run in. Falls back to UTC when the zone is not installed.
/// </summary>
public static class FleetTime
{
    /// <summary>IANA id of the fleet's time zone (Jordan).</summary>
    public const string ZoneId = "Asia/Amman";

    private static readonly TimeZoneInfo Zone = Resolve();

    /// <summary>A UTC time as the fleet reads it, for example "Tue 29 Dec 2026, 10:00 (Amman time)".</summary>
    public static string Format(DateTime utc)
    {
        var value = utc.Kind == DateTimeKind.Local ? utc.ToUniversalTime() : DateTime.SpecifyKind(utc, DateTimeKind.Utc);
        var local = TimeZoneInfo.ConvertTimeFromUtc(value, Zone);
        var label = Zone == TimeZoneInfo.Utc ? "UTC" : "Amman time";
        return $"{local.ToString("ddd d MMM yyyy, HH:mm", CultureInfo.InvariantCulture)} ({label})";
    }

    private static TimeZoneInfo Resolve()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(ZoneId);
        }
        catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            return TimeZoneInfo.Utc;
        }
    }
}
