using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Coaching;

public sealed class RescheduleCoachingSessionRequest
{
    [Required(ErrorMessage = "ScheduledAt is required.")]
    public DateTimeOffset? ScheduledAt { get; set; }
}