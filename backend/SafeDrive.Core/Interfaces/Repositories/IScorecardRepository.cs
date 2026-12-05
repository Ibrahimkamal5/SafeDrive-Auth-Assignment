using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Interfaces.Repositories;

/// <summary>Data of a driver's scorecard (FR-27) and of the scorecard export (FR-28).</summary>
public interface IScorecardRepository
{
    /// <summary>A driver account (any status), or null when the id is not a driver.</summary>
    Task<User?> GetDriverAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>One driver's daily score history from <paramref name="fromDate"/>.</summary>
    Task<IReadOnlyList<(DateOnly Date, decimal Score)>> GetScoreHistoryAsync(
        int driverId, DateOnly fromDate, CancellationToken cancellationToken = default);

    /// <summary>Report rows for one driver, or every active driver, between two UTC instants (end exclusive).</summary>
    Task<IReadOnlyList<ScorecardReportData>> GetReportDataAsync(
        int? driverId, DateTime fromUtc, DateTime toUtcExclusive, CancellationToken cancellationToken = default);
}

/// <summary>Raw figures of one driver for the export; the service turns them into a report row.</summary>
public sealed record ScorecardReportData(
    int DriverId,
    string FullName,
    string Email,
    string? LicenceNumber,
    IReadOnlyList<TripScoreSample> Trips,
    IReadOnlyDictionary<DrivingEventType, int> EventsByType,
    int CoachingSessions);
