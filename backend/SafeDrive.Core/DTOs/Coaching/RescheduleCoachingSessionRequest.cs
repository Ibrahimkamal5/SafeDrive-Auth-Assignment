using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Coaching;

public sealed class RescheduleCoachingSessionRequest
{
    [Required]
    public DateTimeOffset? ScheduledAt { get; set; }
}