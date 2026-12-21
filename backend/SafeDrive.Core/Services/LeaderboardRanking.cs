using SafeDrive.Core.DTOs.Leaderboard;

namespace SafeDrive.Core.Services;

/// <summary>
/// Ranks drivers by their 30-day score, highest first (brief §10.1). Equal scores share a rank and the next rank
/// skips ("1, 2, 2, 4"), so a tie is never decided by the name. Within a tie drivers are listed by name.
/// </summary>
public static class LeaderboardRanking
{
    public static IReadOnlyList<(int Rank, RankedDriver Driver)> Rank(IEnumerable<RankedDriver> drivers)
    {
        var ordered = drivers
            .OrderByDescending(d => d.Score)
            .ThenBy(d => d.FullName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(d => d.DriverId)
            .ToList();

        var ranked = new List<(int, RankedDriver)>(ordered.Count);
        for (var i = 0; i < ordered.Count; i++)
        {
            var rank = i > 0 && ordered[i].Score == ordered[i - 1].Score ? ranked[i - 1].Item1 : i + 1;
            ranked.Add((rank, ordered[i]));
        }

        return ranked;
    }
}
