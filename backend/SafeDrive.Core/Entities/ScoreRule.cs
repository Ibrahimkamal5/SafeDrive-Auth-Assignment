using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Entities;

/// <summary>
/// Penalty points for one event type (one row per <see cref="DrivingEventType"/>, FR-08).
/// Changing a rule affects only scores calculated from then on.
/// </summary>
public class ScoreRule
{
    public int Id { get; set; }

    public DrivingEventType EventType { get; set; }

    public int PenaltyPoints { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
