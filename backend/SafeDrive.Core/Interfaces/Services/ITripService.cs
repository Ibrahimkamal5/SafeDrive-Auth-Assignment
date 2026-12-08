using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.DTOs.Trips;

namespace SafeDrive.Core.Interfaces.Services;

public interface ITripService
{
    /// <summary>
    /// FR-10: starts a trip In Progress for the driver in the chosen vehicle.
    /// Throws <c>NotFoundException</c> (404) for an unknown vehicle and <c>ConflictException</c> (409)
    /// when the driver already has a trip In Progress.
    /// </summary>
    Task<TripDto> StartAsync(int driverId, StartTripRequest request, CancellationToken cancellationToken = default);

    /// <summary>The driver's trip that is In Progress, or null when there is none.</summary>
    Task<TripDto?> GetCurrentAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>
    /// FR-11: saves one driving event on the driver's own trip. Throws <c>NotFoundException</c> (404) when the
    /// trip does not exist or belongs to another driver, and <c>BadRequestException</c> (400) when the trip is not
    /// In Progress or the event time lies outside the trip.
    /// </summary>
    Task<DrivingEventDto> AddEventAsync(int driverId, int tripId, AddDrivingEventRequest request, CancellationToken cancellationToken = default);

    /// <summary>
    /// FR-12: ends the driver's own trip with the distance driven. The trip becomes Completed, gets its score
    /// (FR-15) and the driver's score is recalculated (FR-18). Throws <c>NotFoundException</c> (404) when the trip
    /// does not exist or belongs to another driver, and <c>BadRequestException</c> (400) when it is not In Progress.
    /// </summary>
    Task<TripDto> EndAsync(int driverId, int tripId, EndTripRequest request, CancellationToken cancellationToken = default);

    /// <summary>
    /// FR-13: one page of trips. <paramref name="onlyForDriverId"/> is the caller's id when the caller is a driver
    /// (own trips only) and null for Admins and Safety Managers (all trips). Throws <c>BadRequestException</c> (400)
    /// when From is after To or MinScore is above MaxScore.
    /// </summary>
    Task<PagedResult<TripDto>> SearchAsync(TripQuery query, int? onlyForDriverId, CancellationToken cancellationToken = default);

    /// <summary>
    /// FR-14: one trip with all its events. Throws <c>NotFoundException</c> (404) when the trip does not exist or,
    /// for a driver (<paramref name="onlyForDriverId"/> set), belongs to another driver.
    /// </summary>
    Task<TripDetailsDto> GetDetailsAsync(int tripId, int? onlyForDriverId, CancellationToken cancellationToken = default);
}
