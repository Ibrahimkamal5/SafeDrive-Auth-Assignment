namespace SafeDrive.Core.Enums;

/// <summary>Coaching session lifecycle (brief §5.2). Completed and Missed are final.</summary>
public enum CoachingSessionStatus
{
    Scheduled,
    Completed,
    Missed
}
