using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Coaching;

public sealed class CreateCoachingSessionRequest
{
    [Required(ErrorMessage = "DriverId is required.")]
    [Range(1, int.MaxValue, ErrorMessage = "DriverId must be a valid driver id.")]
    public int? DriverId { get; set; }

    [Required(ErrorMessage = "ScheduledAt is required.")]
    public DateTimeOffset? ScheduledAt { get; set; }

    [Required(ErrorMessage = "Topic is required.")]
    [StringLength(200, MinimumLength = 3, ErrorMessage = "Topic must be between 3 and 200 characters.")]
    public string Topic { get; set; } = string.Empty;

    [Required(ErrorMessage = "At least one driving event is required.")]
    [MinLength(1, ErrorMessage = "At least one driving event is required.")]
    public List<int> EventIds { get; set; } = new();
}