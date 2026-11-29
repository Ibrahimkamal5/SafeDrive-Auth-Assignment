using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Driving event review and disputes (FR-20, FR-21, brief §5.1). Each transition is its own action;
/// the client never sets a status. Wrong transitions return 400 with the reason.
/// </summary>
[ApiController]
[Route("api/events")]
[Produces("application/json")]
public sealed class DisputesController : ControllerBase
{
    private readonly IDisputeService _disputeService;

    public DisputesController(IDisputeService disputeService)
    {
        _disputeService = disputeService;
    }

    /// <summary>Marks a new event as reviewed (New → Reviewed).</summary>
    /// <response code="200">The event, now Reviewed.</response>
    /// <response code="400">The event is not New.</response>
    /// <response code="403">The caller is not a Safety Manager or Admin.</response>
    /// <response code="404">No event with this id.</response>
    [HttpPost("{id:int}/mark-reviewed")]
    [Authorize(Roles = RoleNames.Staff)]
    [ProducesResponseType<DrivingEventDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DrivingEventDto>> MarkReviewed(int id, CancellationToken cancellationToken) =>
        Ok(await _disputeService.MarkReviewedAsync(id, User.GetUserId(), cancellationToken));

    /// <summary>The driver disputes one of their own events within 7 days, with a reason (FR-20).</summary>
    /// <response code="200">The event, now Disputed; the safety managers are notified.</response>
    /// <response code="400">No reason, older than 7 days, already disputed, or the decision is final.</response>
    /// <response code="403">The caller is not a Driver.</response>
    /// <response code="404">No event with this id among the caller's own events.</response>
    [HttpPost("{id:int}/dispute")]
    [Authorize(Roles = RoleNames.Driver)]
    [ProducesResponseType<DrivingEventDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DrivingEventDto>> SubmitDispute(int id, SubmitDisputeRequest request, CancellationToken cancellationToken) =>
        Ok(await _disputeService.SubmitAsync(id, User.GetUserId(), request, cancellationToken));

    /// <summary>Accepts the event (Disputed → Accepted): the event stays in the score (FR-21).</summary>
    /// <response code="200">The event, now Accepted; the driver is notified.</response>
    /// <response code="400">The event is not Disputed.</response>
    /// <response code="403">The caller is not a Safety Manager or Admin.</response>
    /// <response code="404">No event with this id.</response>
    [HttpPost("{id:int}/accept")]
    [Authorize(Roles = RoleNames.Staff)]
    [ProducesResponseType<DrivingEventDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DrivingEventDto>> AcceptDispute(int id, CancellationToken cancellationToken) =>
        Ok(await _disputeService.AcceptAsync(id, User.GetUserId(), cancellationToken));

    /// <summary>Dismisses the event (Disputed → Dismissed): it leaves the score; a note is required (FR-21).</summary>
    /// <response code="200">The event, now Dismissed; the trip score is recalculated and the driver is notified.</response>
    /// <response code="400">No note, or the event is not Disputed.</response>
    /// <response code="403">The caller is not a Safety Manager or Admin.</response>
    /// <response code="404">No event with this id.</response>
    [HttpPost("{id:int}/dismiss")]
    [Authorize(Roles = RoleNames.Staff)]
    [ProducesResponseType<DrivingEventDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DrivingEventDto>> DismissDispute(int id, ReviewDisputeRequest request, CancellationToken cancellationToken) =>
        Ok(await _disputeService.DismissAsync(id, User.GetUserId(), request, cancellationToken));
}
