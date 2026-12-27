using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.DrivingEvents;

/// <summary>Body of <c>POST /api/events/{id}/dispute</c>: a driver disputes one of their own events (FR-20).</summary>
public sealed class SubmitDisputeRequest
{
    /// <summary>Why the driver believes the event is wrong (5 - 1000 characters).</summary>
    [Required(ErrorMessage = "Reason is required.")]
    [StringLength(1000, MinimumLength = 5, ErrorMessage = "Reason must be between 5 and 1000 characters.")]
    public string Reason { get; set; } = string.Empty;
}
