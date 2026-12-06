using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Interfaces.Repositories;

/// <summary>Read-only aggregates for the dashboard (FR-25, FR-26).</summary>
public interface IDashboardRepository
{
    /// <summary>Active drivers with a trip since <paramref name="activeSinceUtc"/>, and their average score.</summary>
    Task<(int Count, decimal? AverageScore)> GetActiveDriversAsync(DateTime activeSinceUtc, CancellationToken cancellationToken = default);

    Task<int> CountHighRiskDriversAsync(CancellationToken cancellationToken = default);

    Task<int> CountEventsSinceAsync(DateTime sinceUtc, CancellationToken cancellationToken = default);

    /// <summary>Trips with status InProgress (#81).</summary>
    Task<int> CountTripsInProgressAsync(CancellationToken cancellationToken = default);

    /// <summary>Events with review status Disputed, waiting for a decision (#81).</summary>
    Task<int> CountOpenDisputesAsync(CancellationToken cancellationToken = default);

    /// <summary>Daily score history rows (date, score) of every driver from <paramref name="fromDate"/>.</summary>
    Task<IReadOnlyList<(DateOnly Date, decimal Score)>> GetScoreHistoryAsync(DateOnly fromDate, CancellationToken cancellationToken = default);

    /// <summary>Non-dismissed event counts since <paramref name="sinceUtc"/>; <paramref name="driverId"/> limits them to one driver.</summary>
    Task<IReadOnlyDictionary<DrivingEventType, int>> CountEventsByTypeAsync(
        DateTime sinceUtc, int? driverId = null, CancellationToken cancellationToken = default);
}
