using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Notifications;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
[Produces("application/json")]
public sealed class NotificationsController : ControllerBase
{
    private readonly INotificationService _service;

    public NotificationsController(INotificationService service)
    {
        _service = service;
    }

    /// <summary>
    /// Gets the authenticated user's notifications.
    /// Supports filtering by unread status and pagination.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<NotificationDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PagedResult<NotificationDto>>> GetAll(
        [FromQuery] NotificationQuery query,
        CancellationToken cancellationToken = default)
    {
        var result = await _service.GetForUserAsync(
            User.GetUserId(),
            query,
            cancellationToken);

        return Ok(result);
    }

    /// <summary>
    /// Gets the authenticated user's unread notification count.
    /// </summary>
    [HttpGet("unread-count")]
    [ProducesResponseType(typeof(UnreadNotificationCountDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UnreadNotificationCountDto>> GetUnreadCount(
        CancellationToken cancellationToken = default)
    {
        var count = await _service.GetUnreadCountAsync(
            User.GetUserId(),
            cancellationToken);

        return Ok(new UnreadNotificationCountDto(count));
    }

    /// <summary>
    /// Marks one of the authenticated user's notifications as read.
    /// A notification belonging to another user is not found.
    /// </summary>
    [HttpPost("{id:int}/read")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MarkAsRead(
        int id,
        CancellationToken cancellationToken = default)
    {
        await _service.MarkAsReadAsync(
            id,
            User.GetUserId(),
            cancellationToken);

        return NoContent();
    }

    /// <summary>
    /// Marks all notifications belonging to the authenticated user as read.
    /// </summary>
    [HttpPost("read-all")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> MarkAllAsRead(
        CancellationToken cancellationToken = default)
    {
        await _service.MarkAllAsReadAsync(
            User.GetUserId(),
            cancellationToken);

        return NoContent();
    }
}
