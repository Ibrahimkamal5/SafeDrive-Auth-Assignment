using SafeDrive.Core.DTOs.Badges;
using SafeDrive.Core.DTOs.Leaderboard;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>Badges and the leaderboard (brief §10.1, extra feature).</summary>
public interface IBadgeService
{
    /// <summary>
    /// Awards the badges earned up to <paramref name="nowUtc"/> and notifies each driver. Run by the nightly job after
    /// the scores are recalculated; running it again the same day awards nothing twice.
    /// </summary>
    Task<BadgeAwardResult> AwardBadgesAsync(DateTime nowUtc, CancellationToken cancellationToken = default);

    /// <summary>The badge catalogue with how to earn each badge.</summary>
    Task<IReadOnlyList<BadgeDto>> GetCatalogAsync(CancellationToken cancellationToken = default);

    /// <summary>The badges a driver earned, newest first. Unknown or non-driver ids are not found.</summary>
    Task<IReadOnlyList<EarnedBadgeDto>> GetEarnedAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>
    /// The leaderboard. A driver gets the top 10 and their own entry, and sees no other driver's risk level; staff get
    /// the top <paramref name="top"/> (at most 100).
    /// </summary>
    Task<LeaderboardDto> GetLeaderboardAsync(
        int userId,
        bool isDriver,
        int top,
        CancellationToken cancellationToken = default);
}
