using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.Trips;

/// <summary>
/// A trip as returned by the API (docs/API-CONTRACT.md, section 2). <c>Status</c> is the name: InProgress or Completed.
/// Not sealed: <see cref="TripDetailsDto"/> adds the events to it (FR-14).
/// </summary>
public record TripDto(
    int Id,
    int DriverId,
    string DriverName,
    int VehicleId,
    string PlateNumber,
    DateTime StartedAt,
    DateTime? EndedAt,
    decimal? DistanceKm,
    decimal? Score,
    string Status,
    int EventCount)
{
    /// <summary>Maps a trip whose <see cref="Trip.Driver"/>, <see cref="Trip.Vehicle"/> and <see cref="Trip.Events"/> are loaded.</summary>
    public static TripDto From(Trip t) => new(
        t.Id,
        t.DriverId,
        t.Driver.FullName,
        t.VehicleId,
        t.Vehicle.PlateNumber,
        t.StartedAt,
        t.EndedAt,
        t.DistanceKm,
        t.Score,
        t.Status.ToString(),
        t.Events.Count);
}
