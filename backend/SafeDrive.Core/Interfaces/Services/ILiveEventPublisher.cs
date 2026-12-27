using SafeDrive.Core.DTOs.DrivingEvents;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>
/// Pushes saved driving events to the live monitoring screen (FR-19). Core only knows this interface; the API
/// implements it with SignalR, so the service layer has no dependency on the web framework.
/// </summary>
public interface ILiveEventPublisher
{
    /// <summary>Sends the event to every connected Admin and Safety Manager.</summary>
    Task PublishAsync(LiveEventDto liveEvent, CancellationToken cancellationToken = default);

    /// <summary>
    /// Tells every connected Admin and Safety Manager that a trip started or ended, so the "trips in progress"
    /// count of the app shell updates at once instead of at its next one-minute refresh.
    /// </summary>
    Task PublishTripChangedAsync(int tripId, string status, CancellationToken cancellationToken = default);
}
