namespace SafeDrive.Core.DTOs.Dashboard;

/// <summary>One point of the fleet score line chart (FR-26). AverageScore is null for a week without data.</summary>
public sealed record FleetScoreWeekDto(DateOnly WeekStart, decimal? AverageScore);
