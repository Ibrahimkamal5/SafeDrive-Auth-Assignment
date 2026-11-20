using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Entities;

/// <summary>A coaching session between a safety manager and a driver about linked events (FR-22, FR-23).</summary>
public class CoachingSession
{
    public int Id { get; set; }

    public int DriverId { get; set; }
    public User Driver { get; set; } = null!;

    public int ManagerId { get; set; }
    public User Manager { get; set; } = null!;

    public DateTime ScheduledAt { get; set; }

    public string Topic { get; set; } = string.Empty;

    public CoachingSessionStatus Status { get; set; } = CoachingSessionStatus.Scheduled;

    /// <summary>Required when the session is completed.</summary>
    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Driving events discussed in the session (table CoachingSessionEvents).</summary>
    public ICollection<DrivingEvent> Events { get; set; } = new List<DrivingEvent>();
}
