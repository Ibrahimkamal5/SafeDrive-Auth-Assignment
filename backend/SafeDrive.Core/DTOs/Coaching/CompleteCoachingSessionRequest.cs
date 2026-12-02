using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Coaching;

public sealed class CompleteCoachingSessionRequest
{
    [Required]
    [StringLength(2000, MinimumLength = 3)]
    public string Notes { get; set; } = string.Empty;
}