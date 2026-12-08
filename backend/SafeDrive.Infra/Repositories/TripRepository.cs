using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class TripRepository : ITripRepository
{
    private readonly AppDbContext _db;

    public TripRepository(AppDbContext db)
    {
        _db = db;
    }

    // Driver, vehicle and events are loaded for TripDto (driver name, plate number, event count).
    private IQueryable<Trip> TripsWithDetails() =>
        _db.Trips
            .AsNoTracking()
            .Include(t => t.Driver)
            .Include(t => t.Vehicle)
            .Include(t => t.Events);

    public Task<Trip?> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
        TripsWithDetails().FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

    public Task<Trip?> GetInProgressForDriverAsync(int driverId, CancellationToken cancellationToken = default) =>
        TripsWithDetails().FirstOrDefaultAsync(
            t => t.DriverId == driverId && t.Status == TripStatus.InProgress,
            cancellationToken);

    public Task<bool> HasTripInProgressAsync(int driverId, CancellationToken cancellationToken = default) =>
        _db.Trips.AnyAsync(t => t.DriverId == driverId && t.Status == TripStatus.InProgress, cancellationToken);

    public Task<bool> VehicleExistsAsync(int vehicleId, CancellationToken cancellationToken = default) =>
        _db.Vehicles.AnyAsync(v => v.Id == vehicleId, cancellationToken);

    public async Task AddAsync(Trip trip, CancellationToken cancellationToken = default) =>
        await _db.Trips.AddAsync(trip, cancellationToken);

    public Task<Trip?> FindAsync(int id, CancellationToken cancellationToken = default) =>
        _db.Trips.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

    // No AsNoTracking: the service changes the trip and saves it.
    public Task<Trip?> GetForUpdateAsync(int id, CancellationToken cancellationToken = default) =>
        _db.Trips
            .Include(t => t.Driver)
            .Include(t => t.Vehicle)
            .Include(t => t.Events)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

    public async Task AddEventAsync(DrivingEvent drivingEvent, CancellationToken cancellationToken = default) =>
        await _db.DrivingEvents.AddAsync(drivingEvent, cancellationToken);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
