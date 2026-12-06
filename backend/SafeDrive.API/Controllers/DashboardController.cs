using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Dashboard;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Dashboard for Admins and Safety Managers: KPI cards (FR-25) and charts (FR-26).
/// Weeks start on Sunday (UTC) and dismissed events are never counted.
/// </summary>
[ApiController]
[Route("api/dashboard")]
[Authorize(Roles = RoleNames.Staff)]
[Produces("application/json")]
public sealed class DashboardController : ControllerBase
{
    private readonly IDashboardService _dashboardService;

    public DashboardController(IDashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    /// <summary>Active drivers, fleet average score, high-risk drivers and events this week (FR-25).</summary>
    /// <response code="200">The four KPI values; fleetAverageScore is null when no active driver has a score.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    [HttpGet("kpis")]
    [ProducesResponseType<DashboardKpiDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<DashboardKpiDto>> GetKpis(CancellationToken cancellationToken) =>
        Ok(await _dashboardService.GetKpisAsync(cancellationToken));

    /// <summary>Trips in progress and open disputes, for the top bar and the sidebar of the app shell (#81).</summary>
    /// <response code="200">Both counts.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    [HttpGet("activity")]
    [ProducesResponseType<DashboardActivityDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<DashboardActivityDto>> GetActivity(CancellationToken cancellationToken) =>
        Ok(await _dashboardService.GetActivityAsync(cancellationToken));

    /// <summary>Fleet average score per week for the line chart (FR-26).</summary>
    /// <param name="weeks">How many weeks, ending with the current week (1-52, default 8).</param>
    /// <param name="cancellationToken">Cancels the request.</param>
    /// <response code="200">One point per week, oldest first; averageScore is null for a week without data.</response>
    /// <response code="400">weeks is out of range.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    [HttpGet("fleet-score-weekly")]
    [ProducesResponseType<IReadOnlyList<FleetScoreWeekDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<FleetScoreWeekDto>>> GetFleetScoreWeekly(
        [FromQuery, Range(1, 52)] int weeks = 8,
        CancellationToken cancellationToken = default) =>
        Ok(await _dashboardService.GetFleetScoreWeeklyAsync(weeks, cancellationToken));

    /// <summary>Events by type for the bar chart (FR-26).</summary>
    /// <param name="days">How many days back (1-365, default 30).</param>
    /// <param name="cancellationToken">Cancels the request.</param>
    /// <response code="200">Every event type with its count (0 when there are none).</response>
    /// <response code="400">days is out of range.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    [HttpGet("events-by-type")]
    [ProducesResponseType<IReadOnlyList<EventTypeCountDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<EventTypeCountDto>>> GetEventsByType(
        [FromQuery, Range(1, 365)] int days = 30,
        CancellationToken cancellationToken = default) =>
        Ok(await _dashboardService.GetEventsByTypeAsync(days, cancellationToken));
}
