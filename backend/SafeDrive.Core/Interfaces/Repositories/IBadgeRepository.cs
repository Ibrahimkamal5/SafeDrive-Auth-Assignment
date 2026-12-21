using SafeDrive.Core.DTOs.Badges;
using SafeDrive.Core.DTOs.Leaderboard;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

/// <summary>Data access for badges and the leaderboard (brief §10.1).</summary>
public interface IBadgeRepository
{
    /// <summary>The badge catalogue, by id.</summary>
    Task<IReadOnlyList<Badge>> GetBadgesAsync(CancellationToken cancellationToken = default);

    /// <summary>Every active driver with the facts the badge rules need (see <see cref="BadgeCandidate"/>).</summary>
    Task<IReadOnlyList<BadgeCandidate>> GetCandidatesAsync(
        DateTime nowUtc,
        DateOnly historyFrom,
        CancellationToken cancellationToken = default);

    /// <summary>When the badge was last awarded to anyone; null if never.</summary>
    Task<DateTime?> GetLastAwardAsync(int badgeId, CancellationToken cancellationToken = default);

    /// <summary>Adds an award to the current unit of work.</summary>
    void Add(DriverBadge award);

    /// <summary>The badges one driver earned, newest first.</summary>
    Task<IReadOnlyList<EarnedBadgeDto>> GetEarnedAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>For each given driver, the badges they hold and how many times each.</summary>
    Task<IReadOnlyDictionary<int, IReadOnlyList<BadgeCountDto>>> GetBadgeCountsAsync(
        IReadOnlyCollection<int> driverIds,
        CancellationToken cancellationToken = default);

    /// <summary>True when the id belongs to a driver account.</summary>
    Task<bool> IsDriverAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>Active drivers who have a 30-day score (drivers with "No data" are not ranked).</summary>
    Task<IReadOnlyList<RankedDriver>> GetRankedDriversAsync(CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
