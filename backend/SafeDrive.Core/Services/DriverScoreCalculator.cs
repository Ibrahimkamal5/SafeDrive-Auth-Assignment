using SafeDrive.Core.DTOs.Drivers;

namespace SafeDrive.Core.Services;

/// <summary>
/// Driver score (FR-16): the average of the driver's trip scores in the last 30 days, weighted by distance
/// (a long trip counts more than a short one). Pure calculation, no database, so it is easy to test.
/// </summary>
public static class DriverScoreCalculator
{
    /// <summary>How far back the trips count (brief FR-16).</summary>
    public const int WindowDays = 30;

    /// <summary>The score is stored rounded, and the risk level (FR-17) is decided on this rounded value.</summary>
    public const int Decimals = 2;

    /// <summary>Weighted score, or null when there are no trips ("No data").</summary>
    public static decimal? Calculate(IEnumerable<TripScoreSample> trips)
    {
        var list = trips.ToList();
        if (list.Count == 0) return null;

        var totalDistance = list.Sum(t => Math.Max(0m, t.DistanceKm));

        // If every trip has distance 0 there are no weights (division by zero): fall back to a plain average.
        var score = totalDistance > 0
            ? list.Sum(t => t.Score * Math.Max(0m, t.DistanceKm)) / totalDistance
            : list.Average(t => t.Score);

        return Math.Round(score, Decimals, MidpointRounding.AwayFromZero);
    }

    /// <summary>First moment that still counts: now minus 30 days (UTC).</summary>
    public static DateTime WindowStart(DateTime utcNow) => utcNow.AddDays(-WindowDays);
}
