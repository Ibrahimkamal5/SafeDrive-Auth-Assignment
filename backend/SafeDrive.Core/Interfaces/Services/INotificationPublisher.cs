using SafeDrive.Core.DTOs.Notifications;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>
/// Pushes a saved notification to its user's open browser tabs, so the bell updates without reloading (#81).
/// Core only knows this interface; the API implements it with SignalR.
/// </summary>
public interface INotificationPublisher
{
    Task PublishAsync(int userId, NotificationDto notification, CancellationToken cancellationToken = default);
}
