using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Badges;
using SafeDrive.Core.DTOs.Leaderboard;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Tests.Fakes;

/// <summary>Badges and drivers from memory.</summary>
internal sealed class InMemoryBadgeRepository : IBadgeRepository
{
    public List<Badge> Badges { get; } =
    [
        new() { Id = BadgeIds.SmoothDriver, Name = "Smooth Driver", Description = "No harsh braking", Icon = "smooth" },
        new() { Id = BadgeIds.CleanMonth, Name = "Clean Month", Description = "90+ for 30 days", Icon = "clean" },
        new() { Id = BadgeIds.MostImproved, Name = "Most Improved", Description = "Biggest increase", Icon = "improved" }
    ];

    public List<BadgeCandidate> Candidates { get; } = [];
    public List<RankedDriver> Ranked { get; } = [];
    public List<DriverBadge> Awards { get; } = [];
    public HashSet<int> Drivers { get; } = [];
    public int Saves { get; private set; }

    public Task<IReadOnlyList<Badge>> GetBadgesAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<Badge>>(Badges);

    public Task<IReadOnlyList<BadgeCandidate>> GetCandidatesAsync(
        DateTime nowUtc, DateOnly historyFrom, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<BadgeCandidate>>(Candidates);

    public Task<DateTime?> GetLastAwardAsync(int badgeId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Awards.Where(a => a.BadgeId == badgeId).Select(a => (DateTime?)a.EarnedAt).Max());

    public void Add(DriverBadge award) => Awards.Add(award);

    public Task<IReadOnlyList<EarnedBadgeDto>> GetEarnedAsync(int driverId, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<EarnedBadgeDto>>(Awards
            .Where(a => a.DriverId == driverId)
            .OrderByDescending(a => a.EarnedAt)
            .Select(a =>
            {
                var badge = Badges.Single(b => b.Id == a.BadgeId);
                return new EarnedBadgeDto(badge.Id, badge.Name, badge.Description, badge.Icon, a.EarnedAt);
            })
            .ToList());

    public Task<IReadOnlyDictionary<int, IReadOnlyList<BadgeCountDto>>> GetBadgeCountsAsync(
        IReadOnlyCollection<int> driverIds, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyDictionary<int, IReadOnlyList<BadgeCountDto>>>(Awards
            .Where(a => driverIds.Contains(a.DriverId))
            .GroupBy(a => a.DriverId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<BadgeCountDto>)g.GroupBy(a => a.BadgeId)
                    .Select(b => new BadgeCountDto(b.Key, Badges.Single(x => x.Id == b.Key).Name, "", b.Count()))
                    .ToList()));

    public Task<bool> IsDriverAsync(int driverId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Drivers.Contains(driverId));

    public Task<IReadOnlyList<RankedDriver>> GetRankedDriversAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<RankedDriver>>(Ranked);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        Saves++;
        return Task.CompletedTask;
    }
}

/// <summary>Counts the nightly badge runs and returns a fixed result.</summary>
internal sealed class FakeBadgeService : IBadgeService
{
    public int Runs { get; private set; }
    public BadgeAwardResult Result { get; set; } = new(0, 0, 0);

    public Task<BadgeAwardResult> AwardBadgesAsync(DateTime nowUtc, CancellationToken cancellationToken = default)
    {
        Runs++;
        return Task.FromResult(Result);
    }

    public Task<IReadOnlyList<BadgeDto>> GetCatalogAsync(CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<IReadOnlyList<EarnedBadgeDto>> GetEarnedAsync(int driverId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<LeaderboardDto> GetLeaderboardAsync(int userId, bool isDriver, int top, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();
}

/// <summary>Records every single-user notification.</summary>
internal sealed class UserNotificationRecorder : SafeDrive.Core.Interfaces.Services.INotificationService
{
    public List<(int UserId, string Title, string Message, string? Link)> Sent { get; } = [];

    public Task NotifyAsync(int userId, string title, string message, string? link, CancellationToken cancellationToken = default)
    {
        Sent.Add((userId, title, message, link));
        return Task.CompletedTask;
    }

    public Task<SafeDrive.Core.DTOs.Notifications.NotificationDispatchResult> NotifyRoleAsync(
        string role, string title, string message, string? link, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<PagedResult<SafeDrive.Core.DTOs.Notifications.NotificationDto>> GetForUserAsync(
        int userId, SafeDrive.Core.DTOs.Notifications.NotificationQuery query, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<int> GetUnreadCountAsync(int userId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task MarkAsReadAsync(int notificationId, int userId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task MarkAllAsReadAsync(int userId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();
}
