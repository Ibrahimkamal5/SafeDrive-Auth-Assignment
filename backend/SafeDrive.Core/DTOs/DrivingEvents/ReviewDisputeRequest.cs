using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.DrivingEvents;

/// <summary>Body of <c>POST /api/events/{id}/dismiss</c>: the note is required when dismissing (FR-21).</summary>
public sealed class ReviewDisputeRequest
{
    /// <summary>Why the event is removed from the score (5 - 1000 characters).</summary>
    [Required]
    [StringLength(1000, MinimumLength = 5)]
    public string Note { get; set; } = string.Empty;
}
