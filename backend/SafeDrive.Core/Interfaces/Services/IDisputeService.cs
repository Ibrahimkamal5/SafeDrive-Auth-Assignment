using SafeDrive.Core.DTOs.DrivingEvents;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>Driving event review lifecycle (brief §5.1): mark reviewed, dispute (FR-20), accept or dismiss (FR-21).</summary>
public interface IDisputeService
{
    /// <summary>New → Reviewed (staff).</summary>
    Task<DrivingEventDto> MarkReviewedAsync(int eventId, int reviewerId, CancellationToken cancellationToken = default);

    /// <summary>New or Reviewed → Disputed (the event's driver, within 7 days). Notifies the safety managers.</summary>
    Task<DrivingEventDto> SubmitAsync(int eventId, int driverId, SubmitDisputeRequest request, CancellationToken cancellationToken = default);

    /// <summary>Disputed → Accepted (staff): the event stays in the score. Notifies the driver.</summary>
    Task<DrivingEventDto> AcceptAsync(int eventId, int reviewerId, CancellationToken cancellationToken = default);

    /// <summary>Disputed → Dismissed (staff, note required): the event leaves the score and the trip score is recalculated. Notifies the driver.</summary>
    Task<DrivingEventDto> DismissAsync(int eventId, int reviewerId, ReviewDisputeRequest request, CancellationToken cancellationToken = default);
}
