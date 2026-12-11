using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;
using SafeDrive.Core.Enums;

namespace SafeDrive.Core.DTOs.DrivingEvents;

/// <summary>
/// Filters for <c>GET /api/events</c> (FR-21, #72). A driver always gets only their own events.
/// Enum filters accept the names (<c>type=Speeding</c>); an unknown name or number returns 400.
/// </summary>
public sealed class DrivingEventQuery : PagedQuery
{
    [Range(1, int.MaxValue)]
    public int? DriverId { get; set; }

    [Range(1, int.MaxValue)]
    public int? TripId { get; set; }

    [EnumDataType(typeof(DrivingEventType), ErrorMessage = "Unknown event type.")]
    public DrivingEventType? Type { get; set; }

    [EnumDataType(typeof(Severity), ErrorMessage = "Severity must be Low, Medium or High.")]
    public Severity? Severity { get; set; }

    [EnumDataType(typeof(ReviewStatus), ErrorMessage = "Unknown review status.")]
    public ReviewStatus? ReviewStatus { get; set; }

    public DateTimeOffset? From { get; set; }

    public DateTimeOffset? To { get; set; }

    /// <summary><c>occurredAt</c> (default) or <c>severity</c> (Low, Medium, High).</summary>
    [Required]
    [OneOf("occurredAt", "severity",
        ErrorMessage = "SortBy must be occurredAt or severity.")]
    public string SortBy { get; set; } = "occurredAt";

    /// <summary><c>asc</c> (default) or <c>desc</c>.</summary>
    [Required]
    [OneOf("asc", "desc",
        ErrorMessage = "SortDirection must be asc or desc.")]
    public string SortDirection { get; set; } = "asc";
}
