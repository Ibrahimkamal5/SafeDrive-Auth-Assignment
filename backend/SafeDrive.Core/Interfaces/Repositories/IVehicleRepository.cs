using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IVehicleRepository
{
    /// <summary>All vehicles ordered by plate number (read-only).</summary>
    Task<IReadOnlyList<Vehicle>> GetAllAsync(CancellationToken cancellationToken = default);

    /// <summary>One vehicle, tracked so it can be updated or deleted.</summary>
    Task<Vehicle?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>True if another vehicle already uses this (already normalized) plate.</summary>
    Task<bool> PlateExistsAsync(string plateNumber, int? excludeId = null, CancellationToken cancellationToken = default);

    Task<bool> HasTripsAsync(int id, CancellationToken cancellationToken = default);

    Task AddAsync(Vehicle vehicle, CancellationToken cancellationToken = default);

    void Remove(Vehicle vehicle);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
