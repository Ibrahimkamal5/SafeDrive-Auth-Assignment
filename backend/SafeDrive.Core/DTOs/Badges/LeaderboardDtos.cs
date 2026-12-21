using SafeDrive.Core.DTOs.Badges;

namespace SafeDrive.Core.DTOs.Leaderboard;

/// <summary>One ranked driver. Drivers with the same score share a rank (1, 2, 2, 4).</summary>
public sealed record LeaderboardEntryDto(
    int Rank,
    int DriverId,
    string FullName,
    string? PhotoUrl,
    decimal Score,
    string? RiskLevel,
    bool IsMe,
    IReadOnlyList<BadgeCountDto> Badges);

/// <summary>
/// The leaderboard (brief §10.1): drivers ranked by their 30-day score. A driver gets the top 10 and their own
/// entry in <see cref="Me"/> (null while they have no score); staff get the full ranking.
/// </summary>
public sealed record LeaderboardDto(
    IReadOnlyList<LeaderboardEntryDto> Entries,
    LeaderboardEntryDto? Me,
    int RankedDrivers,
    DateTime GeneratedAt);

/// <summary>An active driver with a score, as read from the database.</summary>
public sealed record RankedDriver(int DriverId, string FullName, string? PhotoUrl, decimal Score, string? RiskLevel);
