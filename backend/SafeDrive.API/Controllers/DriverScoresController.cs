using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Driver 30-day score (FR-16) and risk level (FR-17). The nightly job and the trip workflow call
/// <see cref="IDriverScoreService"/> directly; these endpoints let an Admin trigger and check it.
/// </summary>
[ApiController]
[Route("api/driver-scores")]
[Authorize(Roles = RoleNames.Admin)]
[Produces("application/json")]
public sealed class DriverScoresController : ControllerBase
{
    private readonly IDriverScoreService _driverScoreService;

    public DriverScoresController(IDriverScoreService driverScoreService)
    {
        _driverScoreService = driverScoreService;
    }

    /// <summary>Recalculates one driver's score and risk level.</summary>
    /// <response code="200">The new score ("No data" when the driver has no trips in the last 30 days).</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    /// <response code="404">No driver with this id.</response>
    [HttpPost("{driverId:int}/recalculate")]
    [ProducesResponseType<DriverScoreDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DriverScoreDto>> Recalculate(int driverId, CancellationToken cancellationToken) =>
        Ok(await _driverScoreService.RecalculateDriverAsync(driverId, cancellationToken));

    /// <summary>Recalculates every driver.</summary>
    /// <response code="200">One result per driver.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    [HttpPost("recalculate-all")]
    [ProducesResponseType<IReadOnlyList<DriverScoreDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<DriverScoreDto>>> RecalculateAll(CancellationToken cancellationToken) =>
        Ok(await _driverScoreService.RecalculateAllDriversAsync(cancellationToken));
}
