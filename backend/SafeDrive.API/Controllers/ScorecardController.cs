using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Scorecard;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Driver scorecard (FR-27): current score and risk level, score per week (last 8 weeks) and events by type
/// (last 30 days). A driver reads their own; Admins and Safety Managers can open any driver's.
/// </summary>
[ApiController]
[Route("api/scorecard")]
[Produces("application/json")]
public sealed class ScorecardController : ControllerBase
{
    private readonly IScorecardService _scorecardService;

    public ScorecardController(IScorecardService scorecardService)
    {
        _scorecardService = scorecardService;
    }

    /// <summary>The signed-in driver's scorecard.</summary>
    /// <response code="200">The scorecard; weeks without data have a null score.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not a driver.</response>
    [HttpGet("me")]
    [Authorize(Roles = RoleNames.Driver)]
    [ProducesResponseType<DriverScorecardDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<DriverScorecardDto>> GetMine(CancellationToken cancellationToken) =>
        Ok(await _scorecardService.GetScorecardAsync(User.GetUserId(), cancellationToken));

    /// <summary>Any driver's scorecard, for the driver page of the dashboard.</summary>
    /// <response code="200">The scorecard.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    /// <response code="404">No driver with this id.</response>
    [HttpGet("{driverId:int}")]
    [Authorize(Roles = RoleNames.Staff)]
    [ProducesResponseType<DriverScorecardDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DriverScorecardDto>> GetForDriver(int driverId, CancellationToken cancellationToken) =>
        Ok(await _scorecardService.GetScorecardAsync(driverId, cancellationToken));
}
