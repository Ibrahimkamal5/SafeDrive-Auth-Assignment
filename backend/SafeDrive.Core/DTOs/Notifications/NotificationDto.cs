using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.Notifications;

/// <summary>
/// Notification returned to the authenticated user (FR-24).
/// </summary>
public sealed record NotificationDto(
    int Id,
    string Title,
    string Message,
    string? Link,
    bool IsRead,
    DateTime CreatedAt)
{
    public static NotificationDto From(Notification notification)
    {
        return new NotificationDto(
            notification.Id,
            notification.Title,
            notification.Message,
            notification.Link,
            notification.IsRead,
            notification.CreatedAt
        );
    }
}
