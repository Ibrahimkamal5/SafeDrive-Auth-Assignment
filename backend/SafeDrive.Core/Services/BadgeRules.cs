using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Badges;

namespace SafeDrive.Core.Services;

/// <summary>
/// When a driver earns each badge (brief §10.1). Pure functions of the data read for the nightly run, so every rule
/// is unit tested without a database. All dates are UTC.
/// </summary>
public static class BadgeRules
{
    /// <summary>"A week with no harsh braking" counts only a real week of driving.</summary>
    public const int SmoothDriverMinTrips = 3;

    public const decimal CleanMonthMinScore = 90m;

    public const int CleanMonthDays = 30;

    public static readonly TimeSpan Week = TimeSpan.FromDays(7);

    /// <summary>
    /// Smooth Driver: at least <see cref="SmoothDriverMinTrips"/> completed trips in the last 7 days and no harsh
    /// braking in them (dismissed events do not count). Earned at most once a week.
    /// </summary>
    public static bool EarnsSmoothDriver(BadgeCandidate driver, DateTime nowUtc) =>
        driver.CompletedTripsLastWeek >= SmoothDriverMinTrips
        && driver.HarshBrakingLastWeek == 0
        && !EarnedSince(driver, BadgeIds.SmoothDriver, nowUtc - Week);

    /// <summary>
    /// Clean Month: a saved score on each of the last 30 days, every one of them 90 or more. Earned at most once
    /// every 30 days.
    /// </summary>
    public static bool EarnsCleanMonth(BadgeCandidate driver, DateTime nowUtc)
    {
        var today = DateOnly.FromDateTime(nowUtc);
        var first = today.AddDays(-(CleanMonthDays - 1));
        var days = driver.History.Where(d => d.Date >= first && d.Date <= today).ToList();

        return days.Select(d => d.Date).Distinct().Count() == CleanMonthDays
               && days.All(d => d.Score >= CleanMonthMinScore)
               && !EarnedSince(driver, BadgeIds.CleanMonth, nowUtc.AddDays(-CleanMonthDays));
    }

    /// <summary>
    /// Most Improved: the driver whose score rose the most during the previous calendar month (last saved score of
    /// the month minus the first). Only a real increase counts; a tie goes to the higher final score, then the lower id.
    /// Null when nobody improved.
    /// </summary>
    public static MostImprovedResult? FindMostImproved(IEnumerable<BadgeCandidate> drivers, DateTime nowUtc)
    {
        var (start, end) = PreviousMonth(nowUtc);
        MostImprovedResult? best = null;

        foreach (var driver in drivers)
        {
            var month = driver.History
                .Where(d => d.Date >= start && d.Date <= end)
                .OrderBy(d => d.Date)
                .ToList();
            if (month.Count < 2)
            {
                continue;
            }

            var candidate = new MostImprovedResult(driver.DriverId, driver.FullName, month[0].Score, month[^1].Score);
            if (candidate.Increase <= 0)
            {
                continue;
            }

            if (best is null
                || candidate.Increase > best.Increase
                || (candidate.Increase == best.Increase && candidate.To > best.To)
                || (candidate.Increase == best.Increase && candidate.To == best.To && candidate.DriverId < best.DriverId))
            {
                best = candidate;
            }
        }

        return best;
    }

    /// <summary>First and last day of the calendar month before <paramref name="nowUtc"/>.</summary>
    public static (DateOnly Start, DateOnly End) PreviousMonth(DateTime nowUtc)
    {
        var firstOfThisMonth = new DateOnly(nowUtc.Year, nowUtc.Month, 1);
        return (firstOfThisMonth.AddMonths(-1), firstOfThisMonth.AddDays(-1));
    }

    /// <summary>First day of the history the rules need: the previous month, or 30 days back if that is earlier.</summary>
    public static DateOnly HistoryStart(DateTime nowUtc)
    {
        var thirtyDaysBack = DateOnly.FromDateTime(nowUtc).AddDays(-(CleanMonthDays - 1));
        var previousMonth = PreviousMonth(nowUtc).Start;
        return previousMonth < thirtyDaysBack ? previousMonth : thirtyDaysBack;
    }

    private static bool EarnedSince(BadgeCandidate driver, int badgeId, DateTime sinceUtc) =>
        driver.LastEarned.TryGetValue(badgeId, out var last) && last > sinceUtc;
}

/// <summary>The Most Improved driver of a month: their first and last score of that month.</summary>
public sealed record MostImprovedResult(int DriverId, string FullName, decimal From, decimal To)
{
    public decimal Increase => To - From;
}
