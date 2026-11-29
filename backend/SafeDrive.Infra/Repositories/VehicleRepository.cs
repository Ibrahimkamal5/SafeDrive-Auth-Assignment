using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class VehicleRepository : IVehicleRepository
{
    private readonly AppDbContext _db;

    public VehicleRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<Vehicle>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await _db.Vehicles
            .AsNoTracking()
            .OrderBy(v => v.PlateNumber)
            .ToListAsync(cancellationToken);

    // Tracked on purpose: the service changes the returned entity and then calls SaveChangesAsync.
    public Task<Vehicle?> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
        _db.Vehicles.FirstOrDefaultAsync(v => v.Id == id, cancellationToken);

    public Task<bool> PlateExistsAsync(string plateNumber, int? excludeId = null, CancellationToken cancellationToken = default) =>
        _db.Vehicles.AnyAsync(
            v => v.PlateNumber == plateNumber && (excludeId == null || v.Id != excludeId),
            cancellationToken);

    public Task<bool> HasTripsAsync(int id, CancellationToken cancellationToken = default) =>
        _db.Trips.AnyAsync(t => t.VehicleId == id, cancellationToken);

    public async Task AddAsync(Vehicle vehicle, CancellationToken cancellationToken = default) =>
        await _db.Vehicles.AddAsync(vehicle, cancellationToken);

    public void Remove(Vehicle vehicle) => _db.Vehicles.Remove(vehicle);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
