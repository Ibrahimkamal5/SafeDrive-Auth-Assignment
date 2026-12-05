using SafeDrive.Core.Enums;

namespace SafeDrive.Core.DTOs.Reports;

/// <summary>The data of a scorecard export (FR-28), shared by the Excel and PDF writers.</summary>
public sealed record ScorecardReport(DateOnly From, DateOnly To, DateTime GeneratedAtUtc, IReadOnlyList<ScorecardReportRow> Drivers);

/// <summary>One driver over the report period.</summary>
/// <param name="Trips">Completed trips started in the period.</param>
/// <param name="DistanceKm">Total distance of those trips.</param>
/// <param name="Score">Distance-weighted average of those trip scores (same rule as FR-16); null without trips.</param>
/// <param name="RiskLevel">Risk level of <paramref name="Score"/> (FR-17), or "No data".</param>
/// <param name="EventsByType">Non-dismissed events in the period, one entry per type.</param>
/// <param name="CoachingSessions">Coaching sessions scheduled in the period, any status.</param>
public sealed record ScorecardReportRow(
    int DriverId,
    string FullName,
    string Email,
    string? LicenceNumber,
    int Trips,
    decimal DistanceKm,
    decimal? Score,
    string RiskLevel,
    IReadOnlyDictionary<DrivingEventType, int> EventsByType,
    int CoachingSessions);

/// <summary>A generated file.</summary>
public sealed record ReportFile(byte[] Content, string ContentType, string FileName);
