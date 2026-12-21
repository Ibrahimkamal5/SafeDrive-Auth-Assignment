using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Leaderboard;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Services;
using SafeDrive.Tests.Fakes;

namespace SafeDrive.Tests.Badges;

/// <summary>Brief §10.1: the leaderboard ranks drivers by their 30-day score.</summary>
public class LeaderboardTests
{
    private readonly InMemoryBadgeRepository _repository = new();
    private readonly UserNotificationRecorder _notifications = new();

    private BadgeService Service() => new(_repository, _notifications);

    private static RankedDriver Ranked(int id, decimal score, string? name = null) =>
        new(id, name ?? $"Driver {id:00}", null, score, score >= 80 ? "Low" : score >= 60 ? "Medium" : "High");

    [Fact]
    public void Equal_scores_share_a_rank_and_the_next_rank_skips()
    {
        var ranked = LeaderboardRanking.Rank(
        [
            Ranked(1, 70m), Ranked(2, 91m, "Zaid"), Ranked(3, 91m, "Ahmad"), Ranked(4, 88.5m)
        ]);

        Assert.Equal(new[] { 1, 1, 3, 4 }, ranked.Select(r => r.Rank));
        Assert.Equal(new[] { 3, 2, 4, 1 }, ranked.Select(r => r.Driver.DriverId));   // a tie is listed by name
    }

    [Fact]
    public async Task A_driver_sees_the_top_10_and_their_own_rank_without_other_drivers_risk_levels()
    {
        _repository.Ranked.AddRange(Enumerable.Range(1, 14).Select(i => Ranked(i, 100 - i)));

        var board = await Service().GetLeaderboardAsync(userId: 13, isDriver: true, top: 100);

        Assert.Equal(10, board.Entries.Count);
        Assert.Equal(14, board.RankedDrivers);
        Assert.All(board.Entries, e => Assert.Null(e.RiskLevel));
        Assert.NotNull(board.Me);
        Assert.Equal(13, board.Me.Rank);
        Assert.True(board.Me.IsMe);
        Assert.Equal("Low", board.Me.RiskLevel);
    }

    [Fact]
    public async Task A_driver_without_a_score_is_not_ranked()
    {
        _repository.Ranked.Add(Ranked(1, 90m));

        var board = await Service().GetLeaderboardAsync(userId: 5, isDriver: true, top: 10);

        Assert.Null(board.Me);
        Assert.Single(board.Entries);
    }

    [Fact]
    public async Task Staff_get_the_requested_number_of_drivers_with_risk_levels_and_badges()
    {
        _repository.Ranked.AddRange(Enumerable.Range(1, 30).Select(i => Ranked(i, 100 - i)));
        _repository.Awards.Add(new DriverBadge { DriverId = 2, BadgeId = BadgeIds.CleanMonth, EarnedAt = DateTime.UtcNow });
        _repository.Awards.Add(new DriverBadge { DriverId = 2, BadgeId = BadgeIds.CleanMonth, EarnedAt = DateTime.UtcNow.AddDays(-40) });

        var board = await Service().GetLeaderboardAsync(userId: 99, isDriver: false, top: 25);

        Assert.Equal(25, board.Entries.Count);
        Assert.Null(board.Me);
        Assert.All(board.Entries, e => Assert.NotNull(e.RiskLevel));
        var badge = Assert.Single(board.Entries[1].Badges);
        Assert.Equal(("Clean Month", 2), (badge.Name, badge.Count));
    }

    [Fact]
    public async Task Top_must_be_between_1_and_100()
    {
        await Assert.ThrowsAsync<BadRequestException>(() => Service().GetLeaderboardAsync(1, false, 0));
        await Assert.ThrowsAsync<BadRequestException>(() => Service().GetLeaderboardAsync(1, false, 101));
    }

    [Fact]
    public async Task Badges_of_an_unknown_driver_are_not_found()
    {
        await Assert.ThrowsAsync<NotFoundException>(() => Service().GetEarnedAsync(42));
    }
}
