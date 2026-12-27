using Microsoft.AspNetCore.SignalR;
using SafeDrive.API.Hubs;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Services;

/// <summary>
/// Sends saved driving events (FR-19) and trip starts and ends to the <c>safety-managers</c> group of
/// <see cref="SafetyHub"/>.
/// </summary>
public sealed class SignalRLiveEventPublisher : ILiveEventPublisher
{
    private readonly IHubContext<SafetyHub> _hub;

    public SignalRLiveEventPublisher(IHubContext<SafetyHub> hub)
    {
        _hub = hub;
    }

    public Task PublishAsync(LiveEventDto liveEvent, CancellationToken cancellationToken = default) =>
        _hub.Clients
            .Group(SafetyHub.SafetyManagersGroup)
            .SendAsync(SafetyHub.EventReceived, liveEvent, cancellationToken);

    public Task PublishTripChangedAsync(int tripId, string status, CancellationToken cancellationToken = default) =>
        _hub.Clients
            .Group(SafetyHub.SafetyManagersGroup)
            .SendAsync(SafetyHub.TripChanged, new { tripId, status }, cancellationToken);
}
