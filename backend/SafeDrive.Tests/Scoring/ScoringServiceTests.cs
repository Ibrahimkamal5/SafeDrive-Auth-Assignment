using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Services;
using SafeDrive.Tests.Fakes;

namespace SafeDrive.Tests.Scoring;

/// <summary>FR-15: max(0, 100 - penalty points x severity), dismissed events excluded (FR-21).</summary>
public class ScoringServiceTests
{
    // The seeded default rules (FR-08).
    private static readonly Dictionary<DrivingEventType, int> DefaultRules = new()
    {
        [DrivingEventType.Speeding] = 10,
        [DrivingEventType.HarshBraking] = 8,
        [DrivingEventType.HarshAcceleration] = 6,
        [DrivingEventType.SharpTurn] = 5,
        [DrivingEventType.PhoneUse] = 15
    };

    private static ScoringService Service(Dictionary<DrivingEventType, int>? rules = null) =>
        new(new FakeScoreRuleService(rules ?? DefaultRules));

    private static DrivingEvent Event(DrivingEventType type, Severity severity, ReviewStatus status = ReviewStatus.New) =>
        new() { Type = type, Severity = severity, ReviewStatus = status };

    [Fact]
    public async Task A_trip_without_events_scores_100()
    {
        Assert.Equal(100m, await Service().CalculateTripScoreAsync([]));
    }

    [Fact]
    public async Task Each_event_costs_its_points_times_severity()
    {
        // 100 - (8 x 2 + 10 x 3 + 15 x 1) = 39
        var score = await Service().CalculateTripScoreAsync(
        [
            Event(DrivingEventType.HarshBraking, Severity.Medium),
            Event(DrivingEventType.Speeding, Severity.High),
            Event(DrivingEventType.PhoneUse, Severity.Low)
        ]);

        Assert.Equal(39m, score);
    }

    [Fact]
    public async Task Dismissed_events_no_longer_count()
    {
        var score = await Service().CalculateTripScoreAsync(
        [
            Event(DrivingEventType.Speeding, Severity.High, ReviewStatus.Dismissed),
            Event(DrivingEventType.SharpTurn, Severity.Low, ReviewStatus.Accepted)
        ]);

        Assert.Equal(95m, score);
    }

    [Fact]
    public async Task The_score_never_goes_below_zero()
    {
        var events = Enumerable.Range(0, 5).Select(_ => Event(DrivingEventType.PhoneUse, Severity.High));

        Assert.Equal(0m, await Service().CalculateTripScoreAsync(events));
    }

    [Fact]
    public async Task An_inactive_rule_costs_nothing()
    {
        var rules = new Dictionary<DrivingEventType, int>(DefaultRules) { [DrivingEventType.SharpTurn] = 0 };

        var score = await Service(rules).CalculateTripScoreAsync([Event(DrivingEventType.SharpTurn, Severity.High)]);

        Assert.Equal(100m, score);
    }
}
