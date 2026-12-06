using Microsoft.AspNetCore.SignalR;
using SafeDrive.API.Hubs;
using SafeDrive.Core.DTOs.Notifications;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Services;

/// <summary>Sends a saved notification to the user's own group of <see cref="SafetyHub"/> (#81).</summary>
public sealed class SignalRNotificationPublisher : INotificationPublisher
{
    private readonly IHubContext<SafetyHub> _hub;

    public SignalRNotificationPublisher(IHubContext<SafetyHub> hub)
    {
        _hub = hub;
    }

    public Task PublishAsync(int userId, NotificationDto notification, CancellationToken cancellationToken = default) =>
        _hub.Clients
            .Group(SafetyHub.UserGroup(userId))
            .SendAsync(SafetyHub.NotificationCreated, notification, cancellationToken);
}
