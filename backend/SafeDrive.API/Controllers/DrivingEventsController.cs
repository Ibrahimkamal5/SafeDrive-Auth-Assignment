
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// The driving event list (FR-21): the review queue of the Safety Managers and the driver's own events.
/// The review actions on one event are in <see cref="DisputesController"/>.
/// </summary>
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

    /// <summary>
    /// One page of driving events: filter by driver, trip, type, severity, review status and time; sort by time or
    /// severity. A driver always gets only their own events (any driverId they send is ignored); Admins and Safety
    /// Managers get every event.
    /// </summary>
    /// <response code="200">The page of events, oldest first by default.</response>
    /// <response code="400">Invalid paging, filter or sort value, or From after To.</response>
    /// <response code="401">Missing or invalid token.</response>
    [HttpGet]
    [ProducesResponseType<PagedResult<DrivingEventDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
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
