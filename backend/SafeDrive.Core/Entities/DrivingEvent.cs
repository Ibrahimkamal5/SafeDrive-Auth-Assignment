using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Entities;

/// <summary>
/// A driving event sent while a trip is in progress (FR-11), together with its review / dispute data
/// (brief §5.1). Status changes happen only in the service layer.
/// </summary>
public class DrivingEvent
{
    public int Id { get; set; }

    public int TripId { get; set; }
    public Trip Trip { get; set; } = null!;

    public DrivingEventType Type { get; set; }

    public Severity Severity { get; set; }

    public decimal SpeedKmh { get; set; }

    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }

    public DateTime OccurredAt { get; set; }

    // ---- Review / dispute ----
    public ReviewStatus ReviewStatus { get; set; } = ReviewStatus.New;

    /// <summary>Required when the driver disputes the event (FR-20).</summary>
    public string? DisputeReason { get; set; }
    public DateTime? DisputedAt { get; set; }

    /// <summary>Required when a safety manager dismisses the event (FR-21).</summary>
    public string? ReviewNote { get; set; }

    public int? ReviewedById { get; set; }
    public User? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }

    /// <summary>Coaching sessions that discuss this event (many-to-many).</summary>
    public ICollection<CoachingSession> CoachingSessions { get; set; } = new List<CoachingSession>();
}
