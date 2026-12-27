using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Trips;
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

    public Task<bool> IsVehicleOnTripAsync(int vehicleId, CancellationToken cancellationToken = default) =>
        _db.Trips.AnyAsync(t => t.VehicleId == vehicleId && t.Status == TripStatus.InProgress, cancellationToken);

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

    public async Task<PagedResult<TripDto>> SearchAsync(TripQuery query, int? onlyForDriverId, CancellationToken cancellationToken = default)
    {
        var trips = _db.Trips.AsNoTracking();

        if (onlyForDriverId is not null)
            trips = trips.Where(t => t.DriverId == onlyForDriverId);

        if (query.DriverId is not null)
            trips = trips.Where(t => t.DriverId == query.DriverId);

        if (query.VehicleId is not null)
            trips = trips.Where(t => t.VehicleId == query.VehicleId);

        // Dates are whole UTC days: From at 00:00, To up to (not including) 00:00 of the next day.
        if (query.From is not null)
        {
            var from = query.From.Value.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            trips = trips.Where(t => t.StartedAt >= from);
        }

        if (query.To is not null)
        {
            var beforeNextDay = query.To.Value.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
            trips = trips.Where(t => t.StartedAt < beforeNextDay);
        }

        // A trip in progress has no score, so a score filter leaves it out (null >= x is not true in SQL).
        if (query.MinScore is not null)
            trips = trips.Where(t => t.Score >= query.MinScore);

        if (query.MaxScore is not null)
            trips = trips.Where(t => t.Score <= query.MaxScore);

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            // [OneOf] on TripQuery.Status means parsing cannot fail here.
            var status = Enum.Parse<TripStatus>(query.Status, ignoreCase: true);
            trips = trips.Where(t => t.Status == status);
        }

        var total = await trips.CountAsync(cancellationToken);

        // Projected straight into TripDto: the database counts the events, so they are not all loaded.
        var items = await ApplySorting(trips, query)
            .Skip(query.RowsToSkip())
            .Take(query.PageSize)
            .Select(t => new TripDto(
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
                t.Events.Count))
            .ToListAsync(cancellationToken);

        return new PagedResult<TripDto>(items, query.Page, query.PageSize, total);
    }

    private static IQueryable<Trip> ApplySorting(IQueryable<Trip> trips, TripQuery query)
    {
        var asc = query.IsAscending();

        // Score and distance: trips in progress (null) go last in both directions; PostgreSQL would otherwise put
        // nulls first when sorting descending. StartedAt, then id, break ties so the pages stay stable.
        IOrderedQueryable<Trip> sorted;
        if (string.Equals(query.SortBy, "score", StringComparison.OrdinalIgnoreCase))
        {
            sorted = trips.OrderBy(t => t.Score == null);
            sorted = asc ? sorted.ThenBy(t => t.Score) : sorted.ThenByDescending(t => t.Score);
            sorted = sorted.ThenByDescending(t => t.StartedAt);
        }
        else if (string.Equals(query.SortBy, "distanceKm", StringComparison.OrdinalIgnoreCase))
        {
            sorted = trips.OrderBy(t => t.DistanceKm == null);
            sorted = asc ? sorted.ThenBy(t => t.DistanceKm) : sorted.ThenByDescending(t => t.DistanceKm);
            sorted = sorted.ThenByDescending(t => t.StartedAt);
        }
        else
        {
            // Default: newest first.
            sorted = asc ? trips.OrderBy(t => t.StartedAt) : trips.OrderByDescending(t => t.StartedAt);
        }

        return asc ? sorted.ThenBy(t => t.Id) : sorted.ThenByDescending(t => t.Id);
    }

    public Task<Trip?> GetDetailsAsync(int id, CancellationToken cancellationToken = default) =>
        _db.Trips
            .AsNoTracking()
            .Include(t => t.Driver)
            .Include(t => t.Vehicle)
            .Include(t => t.Events)
                .ThenInclude(e => e.ReviewedBy)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
