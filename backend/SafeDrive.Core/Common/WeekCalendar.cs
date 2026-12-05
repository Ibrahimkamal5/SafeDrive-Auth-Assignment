namespace SafeDrive.Core.Common;

/// <summary>
/// Week arithmetic shared by the dashboard and scorecard charts. Weeks start on Sunday (brief FR-25) and are
/// calculated on UTC dates.
/// </summary>
public static class WeekCalendar
{
    /// <summary>The Sunday on or before <paramref name="date"/>.</summary>
    public static DateOnly StartOfWeek(DateOnly date) => date.AddDays(-(int)date.DayOfWeek);

    /// <summary>Midnight UTC of the Sunday that starts the current week.</summary>
    public static DateTime StartOfWeekUtc(DateTime utcNow) =>
        DateTime.SpecifyKind(StartOfWeek(DateOnly.FromDateTime(utcNow)).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);

    /// <summary>The first day of the last <paramref name="weeks"/> weeks, oldest first, ending with the current week.</summary>
    public static IReadOnlyList<DateOnly> LastWeekStarts(DateTime utcNow, int weeks)
    {
        var current = StartOfWeek(DateOnly.FromDateTime(utcNow));
        return Enumerable.Range(0, weeks).Select(i => current.AddDays(-7 * (weeks - 1 - i))).ToList();
    }
}
