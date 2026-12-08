using SafeDrive.Core.Common;

namespace SafeDrive.Tests.Common;

/// <summary>Weeks start on Sunday (FR-25) and are calculated on UTC dates.</summary>
public class WeekCalendarTests
{
    [Theory]
    [InlineData("2026-12-06", "2026-12-06")]   // Sunday stays
    [InlineData("2026-12-08", "2026-12-06")]   // Tuesday
    [InlineData("2026-12-12", "2026-12-06")]   // Saturday
    [InlineData("2027-01-01", "2026-12-27")]   // across the year end
    public void Week_starts_on_the_Sunday_before(string date, string expected)
    {
        Assert.Equal(DateOnly.Parse(expected), WeekCalendar.StartOfWeek(DateOnly.Parse(date)));
    }

    [Fact]
    public void Start_of_week_is_midnight_utc()
    {
        var start = WeekCalendar.StartOfWeekUtc(new DateTime(2026, 12, 8, 15, 30, 0, DateTimeKind.Utc));

        Assert.Equal(new DateTime(2026, 12, 6, 0, 0, 0, DateTimeKind.Utc), start);
        Assert.Equal(DateTimeKind.Utc, start.Kind);
    }

    [Fact]
    public void Last_weeks_are_oldest_first_and_end_with_the_current_week()
    {
        var weeks = WeekCalendar.LastWeekStarts(new DateTime(2026, 12, 8, 0, 0, 0, DateTimeKind.Utc), 8);

        Assert.Equal(8, weeks.Count);
        Assert.Equal(new DateOnly(2026, 10, 18), weeks[0]);
        Assert.Equal(new DateOnly(2026, 12, 6), weeks[^1]);
        Assert.All(weeks.Zip(weeks.Skip(1)), pair => Assert.Equal(7, pair.Second.DayNumber - pair.First.DayNumber));
    }
}
