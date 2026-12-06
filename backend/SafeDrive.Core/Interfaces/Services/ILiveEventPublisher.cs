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
}
