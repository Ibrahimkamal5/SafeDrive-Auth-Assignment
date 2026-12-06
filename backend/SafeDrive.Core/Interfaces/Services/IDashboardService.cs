using SafeDrive.Core.DTOs.Dashboard;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>Dashboard KPI cards (FR-25) and charts (FR-26).</summary>
public interface IDashboardService
{
    Task<DashboardKpiDto> GetKpisAsync(CancellationToken cancellationToken = default);

    /// <summary>Fleet average score per week, oldest first, ending with the current week.</summary>
    Task<IReadOnlyList<FleetScoreWeekDto>> GetFleetScoreWeeklyAsync(int weeks, CancellationToken cancellationToken = default);

    /// <summary>Non-dismissed events of the last <paramref name="days"/> days, one entry per type.</summary>
    Task<IReadOnlyList<EventTypeCountDto>> GetEventsByTypeAsync(int days, CancellationToken cancellationToken = default);

    /// <summary>Trips in progress and open disputes, for the app shell (#81).</summary>
    Task<DashboardActivityDto> GetActivityAsync(CancellationToken cancellationToken = default);
}
