using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;
using SafeDrive.Core.Enums;

namespace SafeDrive.Core.DTOs.DrivingEvents;

/// <summary>Filters for GET /api/events (FR-72).</summary>
public sealed class DrivingEventQuery : PagedQuery
{
    [Range(1, int.MaxValue)]
    public int? DriverId { get; set; }

    [Range(1, int.MaxValue)]
    public int? TripId { get; set; }

    public DrivingEventType? Type { get; set; }

    public Severity? Severity { get; set; }

    public ReviewStatus? ReviewStatus { get; set; }

    public DateTimeOffset? From { get; set; }

    public DateTimeOffset? To { get; set; }

    [Required]
    [OneOf("occurredAt", "severity",
        ErrorMessage = "SortBy must be occurredAt or severity.")]
    public string SortBy { get; set; } = "occurredAt";

    [Required]
    [OneOf("asc", "desc",
        ErrorMessage = "SortDirection must be asc or desc.")]
    public string SortDirection { get; set; } = "desc";
}
