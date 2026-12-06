using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.Trips;

/// <summary>Query string of <c>GET /api/trips</c> (FR-13). Every filter is optional and they combine with AND.</summary>
public sealed class TripQuery : PagedQuery
{
    /// <summary>Only this driver's trips. A driver always sees only their own trips, whatever this says.</summary>
    [Range(1, int.MaxValue, ErrorMessage = "DriverId must be a valid driver id.")]
    public int? DriverId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "VehicleId must be a valid vehicle id.")]
    public int? VehicleId { get; set; }

    /// <summary>Trips that started on or after this day (UTC, yyyy-MM-dd).</summary>
    public DateOnly? From { get; set; }

    /// <summary>Trips that started on or before this day (UTC, yyyy-MM-dd), the whole day included.</summary>
    public DateOnly? To { get; set; }

    /// <summary>Lowest trip score. A score filter only finds Completed trips (a trip in progress has no score).</summary>
    [Range(0, 100, ErrorMessage = "MinScore must be between 0 and 100.")]
    public decimal? MinScore { get; set; }

    [Range(0, 100, ErrorMessage = "MaxScore must be between 0 and 100.")]
    public decimal? MaxScore { get; set; }

    /// <summary>InProgress or Completed.</summary>
    [OneOf("InProgress", "Completed", ErrorMessage = "Status must be InProgress or Completed.")]
    public string? Status { get; set; }

    /// <summary>startedAt (default), score or distanceKm. Trips in progress (no score, no distance) are listed last.</summary>
    [OneOf("startedAt", "score", "distanceKm", ErrorMessage = "SortBy must be startedAt, score or distanceKm.")]
    public string? SortBy { get; set; }

    /// <summary>desc (default: newest or highest first) or asc.</summary>
    [OneOf("asc", "desc", ErrorMessage = "SortDirection must be asc or desc.")]
    public string? SortDirection { get; set; }

    /// <summary>A method, not a property, so it does not show up as a query parameter in Swagger.</summary>
    public bool IsAscending() => string.Equals(SortDirection, "asc", StringComparison.OrdinalIgnoreCase);
}
