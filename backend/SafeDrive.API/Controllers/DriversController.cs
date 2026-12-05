using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>The drivers list for Admins and Safety Managers (FR-09): search, risk-level filter, sorting.</summary>
[ApiController]
[Route("api/drivers")]
[Authorize(Roles = RoleNames.Staff)]
[Produces("application/json")]
public sealed class DriversController : ControllerBase
{
    private readonly IDriverService _driverService;

    public DriversController(IDriverService driverService)
    {
        _driverService = driverService;
    }

    /// <summary>One page of drivers: search by name, e-mail or licence; filter by risk level; sort by name or score.</summary>
    /// <response code="200">The page of drivers. RiskLevel is Low, Medium, High or "No data".</response>
    /// <response code="400">Invalid paging, filter or sort value.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    [HttpGet]
    [ProducesResponseType<PagedResult<DriverDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<DriverDto>>> Search([FromQuery] DriverQuery query, CancellationToken cancellationToken) =>
        Ok(await _driverService.SearchAsync(query, cancellationToken));
}
