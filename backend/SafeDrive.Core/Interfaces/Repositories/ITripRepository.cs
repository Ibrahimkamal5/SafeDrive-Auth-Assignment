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

    Task AddAsync(Trip trip, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
