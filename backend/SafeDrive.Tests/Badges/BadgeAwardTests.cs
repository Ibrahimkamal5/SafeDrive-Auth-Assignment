using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Badges;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Services;
using SafeDrive.Tests.Fakes;

namespace SafeDrive.Tests.Badges;

/// <summary>Brief §10.1: the nightly job awards badges and notifies the drivers.</summary>
public class BadgeAwardTests
{
    private static readonly DateTime Now = new(2026, 12, 21, 23, 0, 0, DateTimeKind.Utc);

    private readonly InMemoryBadgeRepository _repository = new();
    private readonly UserNotificationRecorder _notifications = new();

    private BadgeService Service() => new(_repository, _notifications);

    private static BadgeCandidate Driver(int id, int trips, int harshBraking, IReadOnlyList<DailyScore> history) =>
        new(id, $"Driver {id}", trips, harshBraking, history, new Dictionary<int, DateTime>());

    private static List<DailyScore> Last30Days(decimal score) =>
        Enumerable.Range(0, 30).Select(i => new DailyScore(DateOnly.FromDateTime(Now).AddDays(-i), score)).ToList();

    [Fact]
    public async Task Earned_badges_are_saved_once_and_each_driver_is_notified()
    {
        _repository.Candidates.Add(Driver(1, trips: 4, harshBraking: 0, Last30Days(95m)));   // smooth + clean
        _repository.Candidates.Add(Driver(2, trips: 6, harshBraking: 2, Last30Days(70m)));   // nothing

        var result = await Service().AwardBadgesAsync(Now);

        Assert.Equal(new BadgeAwardResult(1, 1, 0), result);
        Assert.Equal(1, _repository.Saves);
        Assert.Equal(new[] { BadgeIds.SmoothDriver, BadgeIds.CleanMonth }, _repository.Awards.Select(a => a.BadgeId));
        Assert.All(_repository.Awards, a => Assert.Equal((1, Now), (a.DriverId, a.EarnedAt)));
        Assert.Equal(new[] { "New badge: Smooth Driver", "New badge: Clean Month" }, _notifications.Sent.Select(n => n.Title));
        Assert.All(_notifications.Sent, n => Assert.Equal("/leaderboard", n.Link));
    }

    [Fact]
    public async Task Most_improved_is_awarded_once_a_month_for_the_month_before()
    {
        _repository.Candidates.Add(Driver(3, trips: 0, harshBraking: 0,
        [
            new(new DateOnly(2026, 11, 1), 52m),
            new(new DateOnly(2026, 11, 30), 74.5m)
        ]));

        var first = await Service().AwardBadgesAsync(Now);
        var again = await Service().AwardBadgesAsync(Now.AddDays(1));

        Assert.Equal(1, first.MostImproved);
        Assert.Equal(0, again.Total);
        var award = Assert.Single(_repository.Awards);
        Assert.Equal((3, BadgeIds.MostImproved), (award.DriverId, award.BadgeId));
        var message = Assert.Single(_notifications.Sent).Message;
        Assert.Contains("November 2026", message);
        Assert.Contains("from 52 to 74.5", message);
    }

    [Fact]
    public async Task Nothing_is_saved_when_no_badge_is_earned()
    {
        _repository.Candidates.Add(Driver(4, trips: 1, harshBraking: 0, []));

        var result = await Service().AwardBadgesAsync(Now);

        Assert.Equal(0, result.Total);
        Assert.Equal(0, _repository.Saves);
        Assert.Empty(_notifications.Sent);
    }

    [Fact]
    public async Task A_driver_who_got_smooth_driver_this_week_does_not_get_it_again()
    {
        _repository.Candidates.Add(new BadgeCandidate(5, "Driver 5", 5, 0, [],
            new Dictionary<int, DateTime> { [BadgeIds.SmoothDriver] = Now.AddDays(-2) }));
        _repository.Awards.Add(new DriverBadge { DriverId = 5, BadgeId = BadgeIds.SmoothDriver, EarnedAt = Now.AddDays(-2) });

        var result = await Service().AwardBadgesAsync(Now);

        Assert.Equal(0, result.SmoothDriver);
    }
}
