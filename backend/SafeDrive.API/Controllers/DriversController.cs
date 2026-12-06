using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// The drivers list for Admins and Safety Managers (FR-09) and each driver's daily score history (FR-18).
/// </summary>
[ApiController]
[Route("api/drivers")]
[Authorize]
[Produces("application/json")]
public sealed class DriversController : ControllerBase
{
    private readonly IDriverService _driverService;
    private readonly IDriverScoreService _driverScoreService;

    public DriversController(IDriverService driverService, IDriverScoreService driverScoreService)
    {
        _driverService = driverService;
        _driverScoreService = driverScoreService;
    }

    /// <summary>One page of drivers: search by name, e-mail or licence; filter by risk level; sort by name or score.</summary>
    /// <response code="200">The page of drivers. RiskLevel is Low, Medium, High or "No data".</response>
    /// <response code="400">Invalid paging, filter or sort value.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    [HttpGet]
    [Authorize(Roles = RoleNames.Staff)]
    [ProducesResponseType<PagedResult<DriverDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<DriverDto>>> Search([FromQuery] DriverQuery query, CancellationToken cancellationToken) =>
        Ok(await _driverService.SearchAsync(query, cancellationToken));

    /// <summary>
    /// A driver's daily score history for the trend charts: one point per day that has a saved score, oldest first.
    /// A driver reads their own; Admins and Safety Managers can read any driver's.
    /// </summary>
    /// <response code="200">The saved daily scores in the range (the last 8 weeks by default).</response>
    /// <response code="400">From is after To, or the range is longer than 366 days.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="404">No driver with this id, or another driver's id when the caller is a driver.</response>
    [HttpGet("{driverId:int}/score-history")]
    [ProducesResponseType<IReadOnlyList<ScoreHistoryPointDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<ScoreHistoryPointDto>>> GetScoreHistory(
        int driverId,
        [FromQuery] ScoreHistoryQuery query,
        CancellationToken cancellationToken)
    {
        int? onlyForDriverId = User.IsInRole(RoleNames.Driver) ? User.GetUserId() : null;
        return Ok(await _driverScoreService.GetHistoryAsync(driverId, query, onlyForDriverId, cancellationToken));
    }
}
