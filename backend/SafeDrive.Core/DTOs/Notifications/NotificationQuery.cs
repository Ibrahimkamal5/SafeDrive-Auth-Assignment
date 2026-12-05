using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.Notifications;

/// <summary>
/// Query parameters for listing the authenticated user's notifications (FR-24).
/// </summary>
public sealed class NotificationQuery : PagedQuery
{
    /// <summary>
    /// When true, return only unread notifications.
    /// </summary>
    public bool UnreadOnly { get; set; } = false;
}
