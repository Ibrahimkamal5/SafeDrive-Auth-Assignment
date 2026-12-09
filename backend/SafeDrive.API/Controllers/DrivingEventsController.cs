
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

[ApiController]
[Route("api/events")]
[Authorize]
[Produces("application/json")]
public sealed class DrivingEventsController : ControllerBase
{
    private readonly IDrivingEventService _service;

    public DrivingEventsController(IDrivingEventService service)
    {
        _service = service;
    }

    [HttpGet]
    [ProducesResponseType(
        typeof(PagedResult<DrivingEventDto>),
        StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<DrivingEventDto>>> GetEvents(
        [FromQuery] DrivingEventQuery query,
        CancellationToken cancellationToken)
    {
        var userId = User.GetUserId();
        var isStaff = User.IsInRole(RoleNames.Admin) ||
                      User.IsInRole(RoleNames.SafetyManager);

        var result = await _service.SearchAsync(
            query,
            userId,
            isStaff,
            cancellationToken);

        return Ok(result);
    }
}
