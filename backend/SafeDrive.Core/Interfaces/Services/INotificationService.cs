using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Notifications;

namespace SafeDrive.Core.Interfaces.Services;

public interface INotificationService
{
    Task<PagedResult<NotificationDto>> GetForUserAsync(
        int userId,
        NotificationQuery query,
        CancellationToken cancellationToken = default);

    Task<int> GetUnreadCountAsync(
        int userId,
        CancellationToken cancellationToken = default);

    Task MarkAsReadAsync(
        int notificationId,
        int userId,
        CancellationToken cancellationToken = default);

    Task MarkAllAsReadAsync(
        int userId,
        CancellationToken cancellationToken = default);

    Task NotifyAsync(
        int userId,
        string title,
        string message,
        string? link,
        CancellationToken cancellationToken = default);

    Task<NotificationDispatchResult> NotifyRoleAsync(
        string role,
        string title,
        string message,
        string? link,
        CancellationToken cancellationToken = default);
}
