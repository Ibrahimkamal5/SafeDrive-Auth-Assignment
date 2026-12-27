using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Coaching;

public sealed class CompleteCoachingSessionRequest
{
    [Required(ErrorMessage = "Notes is required.")]
    [StringLength(2000, MinimumLength = 3, ErrorMessage = "Notes must be between 3 and 2000 characters.")]
    public string Notes { get; set; } = string.Empty;
}