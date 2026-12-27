using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Trips;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface ITripRepository
{
    /// <summary>One trip with its driver, vehicle and events (read-only). Null if it does not exist.</summary>
    Task<Trip?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>The driver's trip that is In Progress, with its driver, vehicle and events (read-only). Null if none.</summary>
    Task<Trip?> GetInProgressForDriverAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>True if the driver already has a trip In Progress (FR-10: only one is allowed).</summary>
    Task<bool> HasTripInProgressAsync(int driverId, CancellationToken cancellationToken = default);

    Task<bool> VehicleExistsAsync(int vehicleId, CancellationToken cancellationToken = default);

    /// <summary>True when another trip is In Progress in this vehicle (one vehicle, one driver at a time).</summary>
    Task<bool> IsVehicleOnTripAsync(int vehicleId, CancellationToken cancellationToken = default);

    Task AddAsync(Trip trip, CancellationToken cancellationToken = default);

    /// <summary>The trip alone, without driver, vehicle or events (read-only, FR-11). Null if it does not exist.</summary>
    Task<Trip?> FindAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>
    /// One trip with its driver, vehicle and events, tracked so changes are saved with
    /// <see cref="SaveChangesAsync"/> (FR-12: ending a trip). Null if it does not exist.
    /// </summary>
    Task<Trip?> GetForUpdateAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>Adds a driving event; saved with <see cref="SaveChangesAsync"/> (FR-11).</summary>
    Task AddEventAsync(DrivingEvent drivingEvent, CancellationToken cancellationToken = default);

    /// <summary>
    /// FR-13: one page of trips, filtered and sorted by <paramref name="query"/>. When
    /// <paramref name="onlyForDriverId"/> has a value only that driver's trips are searched (a driver's own list).
    /// From / To and MinScore / MaxScore are already checked to be in order.
    /// </summary>
    Task<PagedResult<TripDto>> SearchAsync(TripQuery query, int? onlyForDriverId, CancellationToken cancellationToken = default);

    /// <summary>
    /// FR-14: one trip with its driver, vehicle, events and each event's reviewer (read-only). Null if it does not exist.
    /// </summary>
    Task<Trip?> GetDetailsAsync(int id, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
