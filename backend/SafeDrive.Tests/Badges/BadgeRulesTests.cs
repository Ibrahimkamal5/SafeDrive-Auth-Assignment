using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Badges;
using SafeDrive.Core.Services;

namespace SafeDrive.Tests.Badges;

/// <summary>Brief §10.1: when a driver earns Smooth Driver, Clean Month and Most Improved.</summary>
public class BadgeRulesTests
{
    private static readonly DateTime Now = new(2026, 12, 21, 23, 0, 0, DateTimeKind.Utc);

    private static BadgeCandidate Driver(
        int id = 1,
        int trips = 5,
        int harshBraking = 0,
        IReadOnlyList<DailyScore>? history = null,
        Dictionary<int, DateTime>? lastEarned = null) =>
        new(id, $"Driver {id}", trips, harshBraking, history ?? [], lastEarned ?? new Dictionary<int, DateTime>());

    /// <summary>One score per day for the last <paramref name="days"/> days, ending today.</summary>
    private static List<DailyScore> Daily(int days, decimal score) =>
        Enumerable.Range(0, days)
            .Select(i => new DailyScore(DateOnly.FromDateTime(Now).AddDays(-i), score))
            .ToList();

    [Fact]
    public void Smooth_driver_needs_a_real_week_of_driving_without_harsh_braking()
    {
        Assert.True(BadgeRules.EarnsSmoothDriver(Driver(trips: 3), Now));
        Assert.False(BadgeRules.EarnsSmoothDriver(Driver(trips: 2), Now));
        Assert.False(BadgeRules.EarnsSmoothDriver(Driver(trips: 9, harshBraking: 1), Now));
    }

    [Fact]
    public void Smooth_driver_is_earned_at_most_once_a_week()
    {
        var threeDaysAgo = new Dictionary<int, DateTime> { [BadgeIds.SmoothDriver] = Now.AddDays(-3) };
        var eightDaysAgo = new Dictionary<int, DateTime> { [BadgeIds.SmoothDriver] = Now.AddDays(-8) };

        Assert.False(BadgeRules.EarnsSmoothDriver(Driver(lastEarned: threeDaysAgo), Now));
        Assert.True(BadgeRules.EarnsSmoothDriver(Driver(lastEarned: eightDaysAgo), Now));
    }

    [Fact]
    public void Clean_month_needs_90_or_more_on_each_of_the_last_30_days()
    {
        Assert.True(BadgeRules.EarnsCleanMonth(Driver(history: Daily(30, 90m)), Now));
        Assert.True(BadgeRules.EarnsCleanMonth(Driver(history: Daily(45, 97.5m)), Now));
        Assert.False(BadgeRules.EarnsCleanMonth(Driver(history: Daily(29, 99m)), Now));

        var oneBadDay = Daily(30, 95m);
        oneBadDay[12] = oneBadDay[12] with { Score = 89.99m };
        Assert.False(BadgeRules.EarnsCleanMonth(Driver(history: oneBadDay), Now));
    }

    [Fact]
    public void Clean_month_is_earned_at_most_once_every_30_days()
    {
        var recent = new Dictionary<int, DateTime> { [BadgeIds.CleanMonth] = Now.AddDays(-10) };
        var old = new Dictionary<int, DateTime> { [BadgeIds.CleanMonth] = Now.AddDays(-31) };

        Assert.False(BadgeRules.EarnsCleanMonth(Driver(history: Daily(30, 95m), lastEarned: recent), Now));
        Assert.True(BadgeRules.EarnsCleanMonth(Driver(history: Daily(30, 95m), lastEarned: old), Now));
    }

    [Fact]
    public void Most_improved_is_the_biggest_rise_during_the_previous_month()
    {
        List<DailyScore> November(decimal first, decimal last) =>
        [
            new(new DateOnly(2026, 10, 31), 10m),      // before the month: ignored
            new(new DateOnly(2026, 11, 1), first),
            new(new DateOnly(2026, 11, 15), (first + last) / 2),
            new(new DateOnly(2026, 11, 30), last),
            new(new DateOnly(2026, 12, 20), 100m)      // this month: ignored
        ];

        var winner = BadgeRules.FindMostImproved(
        [
            Driver(1, history: November(70m, 78m)),     // +8
            Driver(2, history: November(55m, 71m)),     // +16
            Driver(3, history: November(90m, 85m))      // fell
        ], Now);

        Assert.NotNull(winner);
        Assert.Equal(2, winner.DriverId);
        Assert.Equal(16m, winner.Increase);
    }

    [Fact]
    public void Most_improved_breaks_a_tie_by_the_higher_final_score_and_needs_a_real_rise()
    {
        List<DailyScore> November(decimal first, decimal last) =>
            [new(new DateOnly(2026, 11, 2), first), new(new DateOnly(2026, 11, 29), last)];

        var tie = BadgeRules.FindMostImproved(
            [Driver(1, history: November(60m, 70m)), Driver(2, history: November(75m, 85m))], Now);
        Assert.Equal(2, tie!.DriverId);

        Assert.Null(BadgeRules.FindMostImproved(
            [Driver(1, history: November(80m, 80m)), Driver(2, history: [new(new DateOnly(2026, 11, 3), 50m)])], Now));
    }

    [Fact]
    public void The_previous_month_and_the_history_start_are_calendar_based()
    {
        Assert.Equal((new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30)), BadgeRules.PreviousMonth(Now));
        Assert.Equal((new DateOnly(2025, 12, 1), new DateOnly(2025, 12, 31)),
            BadgeRules.PreviousMonth(new DateTime(2026, 1, 3, 0, 0, 0, DateTimeKind.Utc)));
        Assert.Equal(new DateOnly(2026, 11, 1), BadgeRules.HistoryStart(Now));
        // Early in March the 30-day window reaches back further than the start of February.
        Assert.Equal(new DateOnly(2027, 1, 31), BadgeRules.HistoryStart(new DateTime(2027, 3, 1, 1, 0, 0, DateTimeKind.Utc)));
    }
}
