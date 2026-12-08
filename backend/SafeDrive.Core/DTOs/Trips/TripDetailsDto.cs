using System.Text.Json.Serialization;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.Trips;

/// <summary>
/// One trip with all its events (FR-14): every <see cref="TripDto"/> field plus <c>events</c>, oldest first,
/// for the event list and the map markers.
/// </summary>
public sealed record TripDetailsDto : TripDto
{
    // TripDto(trip) is the copy constructor every record has: it copies the trip fields into this object.
    public TripDetailsDto(TripDto trip, IReadOnlyList<DrivingEventDto> events) : base(trip)
    {
        Events = events;
    }

    /// <summary>Written last in the JSON (the serializer would otherwise put a derived record's own properties first).</summary>
    [JsonPropertyOrder(1)]
    public IReadOnlyList<DrivingEventDto> Events { get; init; }

    /// <summary>
    /// Maps a trip whose driver, vehicle and events are loaded (and each event's reviewer, for the reviewer name).
    /// Dismissed events are listed too, with their review status, so the driver can see the outcome.
    /// </summary>
    public static new TripDetailsDto From(Trip t) => new(
        TripDto.From(t),
        t.Events
            .OrderBy(e => e.OccurredAt)
            .ThenBy(e => e.Id)
            .Select(e => DrivingEventDto.From(e))
            .ToList());
}
