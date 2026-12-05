using SafeDrive.Core.DTOs.Dashboard;

namespace SafeDrive.Core.DTOs.Scorecard;

/// <summary>A driver's scorecard (FR-27).</summary>
/// <param name="CurrentScore">The 30-day score (FR-16); null means "No data".</param>
/// <param name="RiskLevel">Low, Medium, High or "No data" (FR-17).</param>
/// <param name="Weekly">The last 8 weeks, oldest first.</param>
/// <param name="EventsByType">Non-dismissed events of the last 30 days.</param>
public sealed record DriverScorecardDto(
    int DriverId,
    string FullName,
    decimal? CurrentScore,
    string RiskLevel,
    IReadOnlyList<ScoreWeekDto> Weekly,
    IReadOnlyList<EventTypeCountDto> EventsByType);

/// <summary>A driver's average daily score in one week; null for a week without data.</summary>
public sealed record ScoreWeekDto(DateOnly WeekStart, decimal? Score);
