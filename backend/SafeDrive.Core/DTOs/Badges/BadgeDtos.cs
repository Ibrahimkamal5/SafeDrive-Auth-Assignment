using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.Badges;

/// <summary>A badge and how to earn it.</summary>
public sealed record BadgeDto(int Id, string Name, string Description, string Icon)
{
    public static BadgeDto From(Badge badge) => new(badge.Id, badge.Name, badge.Description, badge.Icon);
}

/// <summary>One badge a driver earned, and when.</summary>
public sealed record EarnedBadgeDto(int BadgeId, string Name, string Description, string Icon, DateTime EarnedAt);

/// <summary>A badge a driver holds and how many times they earned it, for the leaderboard.</summary>
public sealed record BadgeCountDto(int BadgeId, string Name, string Icon, int Count);

/// <summary>Result of the nightly badge run.</summary>
public sealed record BadgeAwardResult(int SmoothDriver, int CleanMonth, int MostImproved)
{
    public int Total => SmoothDriver + CleanMonth + MostImproved;
}

/// <summary>
/// What the badge rules need to know about one active driver, read once per nightly run.
/// <see cref="History"/> holds the daily scores from the start of the previous month (or 30 days back, whichever
/// is earlier) until today.
/// </summary>
public sealed record BadgeCandidate(
    int DriverId,
    string FullName,
    int CompletedTripsLastWeek,
    int HarshBrakingLastWeek,
    IReadOnlyList<DailyScore> History,
    IReadOnlyDictionary<int, DateTime> LastEarned);

public sealed record DailyScore(DateOnly Date, decimal Score);
