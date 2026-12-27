using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.DrivingEvents;

/// <summary>Body of <c>POST /api/events/{id}/dismiss</c>: the note is required when dismissing (FR-21).</summary>
public sealed class ReviewDisputeRequest
{
    /// <summary>Why the event is removed from the score (5 - 1000 characters).</summary>
    [Required(ErrorMessage = "Note is required.")]
    [StringLength(1000, MinimumLength = 5, ErrorMessage = "Note must be between 5 and 1000 characters.")]
    public string Note { get; set; } = string.Empty;
}
