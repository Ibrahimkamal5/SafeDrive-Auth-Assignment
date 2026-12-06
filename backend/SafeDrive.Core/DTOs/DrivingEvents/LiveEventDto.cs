using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.DrivingEvents;

/// <summary>
/// A driving event pushed to the live monitoring screen the moment it is saved (FR-19, brief §6.1).
/// <see cref="IsHighSeverity"/> lets the screen highlight the event without knowing the severity rules.
/// </summary>
public sealed record LiveEventDto(
    int Id,
    int TripId,
    int DriverId,
    string DriverName,
    string PlateNumber,
    string Type,
    string Severity,
    decimal SpeedKmh,
    decimal Latitude,
    decimal Longitude,
    DateTime OccurredAt,
    bool IsHighSeverity)
{
    /// <summary>Maps a saved event of a trip whose <see cref="Trip.Driver"/> and <see cref="Trip.Vehicle"/> are loaded.</summary>
    public static LiveEventDto From(DrivingEvent e, Trip trip) => new(
        e.Id,
        trip.Id,
        trip.DriverId,
        trip.Driver.FullName,
        trip.Vehicle.PlateNumber,
        e.Type.ToString(),
        e.Severity.ToString(),
        e.SpeedKmh,
        e.Latitude,
        e.Longitude,
        e.OccurredAt,
        e.Severity == Enums.Severity.High);
}
