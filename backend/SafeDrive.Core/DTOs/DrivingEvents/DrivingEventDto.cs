using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.DrivingEvents;

/// <summary>A driving event with its review / dispute data (docs/API-CONTRACT.md, section 2).</summary>
public sealed record DrivingEventDto(
    int Id,
    int TripId,
    int DriverId,
    string Type,
    string Severity,
    decimal SpeedKmh,
    decimal Latitude,
    decimal Longitude,
    DateTime OccurredAt,
    string ReviewStatus,
    string? DisputeReason,
    DateTime? DisputedAt,
    string? ReviewNote,
    int? ReviewedById,
    string? ReviewedByName,
    DateTime? ReviewedAt)
{
    /// <summary>Maps an event whose <see cref="DrivingEvent.Trip"/> is loaded.</summary>
    public static DrivingEventDto From(DrivingEvent e, string? reviewedByName = null) => new(
        e.Id,
        e.TripId,
        e.Trip.DriverId,
        e.Type.ToString(),
        e.Severity.ToString(),
        e.SpeedKmh,
        e.Latitude,
        e.Longitude,
        e.OccurredAt,
        e.ReviewStatus.ToString(),
        e.DisputeReason,
        e.DisputedAt,
        e.ReviewNote,
        e.ReviewedById,
        reviewedByName ?? e.ReviewedBy?.FullName,
        e.ReviewedAt);
}
