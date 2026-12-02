using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Coaching;

public sealed class CreateCoachingSessionRequest
{
    [Required]
    [Range(1, int.MaxValue)]
    public int? DriverId { get; set; }

    [Required]
    public DateTimeOffset? ScheduledAt { get; set; }

    [Required]
    [StringLength(200, MinimumLength = 3)]
    public string Topic { get; set; } = string.Empty;

    [Required]
    [MinLength(1, ErrorMessage = "At least one driving event is required.")]
    public List<int> EventIds { get; set; } = new();
}