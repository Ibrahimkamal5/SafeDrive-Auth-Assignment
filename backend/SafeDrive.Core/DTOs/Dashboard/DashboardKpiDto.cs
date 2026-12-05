namespace SafeDrive.Core.DTOs.Dashboard;

/// <summary>Dashboard KPI cards (FR-25).</summary>
/// <param name="ActiveDrivers">Active driver accounts with at least one trip in the last 30 days.</param>
/// <param name="FleetAverageScore">Average 30-day score of those drivers; null when none has a score yet.</param>
/// <param name="HighRiskDrivers">Active drivers whose risk level is High.</param>
/// <param name="EventsThisWeek">Driving events since Sunday 00:00 UTC, dismissed events excluded.</param>
public sealed record DashboardKpiDto(int ActiveDrivers, decimal? FleetAverageScore, int HighRiskDrivers, int EventsThisWeek);
