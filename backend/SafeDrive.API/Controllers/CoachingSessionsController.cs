using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Coaching;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Coaching sessions (FR-22, FR-23). Staff schedule, reschedule, complete or mark a session missed;
/// a driver can only read their own sessions. Completed and Missed are final.
/// </summary>
[ApiController]
[Route("api/coaching-sessions")]
[Authorize]
[Produces("application/json")]
public sealed class CoachingSessionsController : ControllerBase
{
    private readonly ICoachingSessionService _service;

    public CoachingSessionsController(ICoachingSessionService service)
    {
        _service = service;
    }

    // FR-22: Schedule a session.
    [HttpPost]
    [Authorize(Roles = RoleNames.Staff)]
    public async Task<ActionResult<CoachingSessionDto>> Create(
        [FromBody] CreateCoachingSessionRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _service.CreateAsync(
            request,
            User.GetUserId(),
            cancellationToken);

        return CreatedAtAction(
            nameof(GetById),
            new { id = result.Id },
            result);
    }

    // FR-22: Drivers see their own sessions. Staff can see all sessions.
    [HttpGet]
    public async Task<ActionResult<PagedResult<CoachingSessionDto>>> GetAll(
        [FromQuery] CoachingSessionQuery query,
        CancellationToken cancellationToken)
    {
        var userRole = User.GetRole();

        if (string.IsNullOrWhiteSpace(userRole))
            return Forbid();

        var result = await _service.SearchAsync(
            query,
            User.GetUserId(),
            userRole,
            cancellationToken);

        return Ok(result);
    }

    // FR-22: Get session details.
    [HttpGet("{id:int}", Name = nameof(GetById))]
    public async Task<ActionResult<CoachingSessionDto>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        var userRole = User.GetRole();

        if (string.IsNullOrWhiteSpace(userRole))
            return Forbid();

        var result = await _service.GetByIdAsync(
            id,
            User.GetUserId(),
            userRole,
            cancellationToken);

        return Ok(result);
    }

    // FR-22: Reschedule a session.
    [HttpPost("{id:int}/reschedule")]
    [Authorize(Roles = RoleNames.Staff)]
    public async Task<ActionResult<CoachingSessionDto>> Reschedule(
        int id,
        [FromBody] RescheduleCoachingSessionRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _service.RescheduleAsync(
            id,
            request,
            User.GetUserId(),
            cancellationToken);

        return Ok(result);
    }

    // FR-23: Complete a session with required notes.
    [HttpPost("{id:int}/complete")]
    [Authorize(Roles = RoleNames.Staff)]
    public async Task<ActionResult<CoachingSessionDto>> Complete(
        int id,
        [FromBody] CompleteCoachingSessionRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _service.CompleteAsync(
            id,
            request,
            User.GetUserId(),
            cancellationToken);

        return Ok(result);
    }

    // FR-23: Mark a session as missed after its scheduled time.
    [HttpPost("{id:int}/mark-missed")]
    [Authorize(Roles = RoleNames.Staff)]
    public async Task<ActionResult<CoachingSessionDto>> MarkMissed(
        int id,
        CancellationToken cancellationToken)
    {
        var result = await _service.MarkMissedAsync(
            id,
            User.GetUserId(),
            cancellationToken);

        return Ok(result);
    }
}
