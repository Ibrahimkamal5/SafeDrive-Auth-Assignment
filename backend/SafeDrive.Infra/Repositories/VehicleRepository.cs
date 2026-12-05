using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Vehicles;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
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

    public async Task<PagedResult<Vehicle>> SearchAsync(VehicleQuery query, CancellationToken cancellationToken = default)
    {
        var vehicles = _db.Vehicles.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = SearchPattern.Contains(query.Search);
            vehicles = vehicles.Where(v =>
                EF.Functions.ILike(v.PlateNumber, pattern, SearchPattern.Escape) ||
                EF.Functions.ILike(v.Model, pattern, SearchPattern.Escape));
        }

        // [OneOf] on VehicleQuery.Type means parsing cannot fail here.
        if (!string.IsNullOrWhiteSpace(query.Type))
        {
            var type = Enum.Parse<VehicleType>(query.Type, ignoreCase: true);
            vehicles = vehicles.Where(v => v.Type == type);
        }

        var total = await vehicles.CountAsync(cancellationToken);

        var items = await ApplySorting(vehicles, query)
            .Skip(query.RowsToSkip())
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<Vehicle>(items, query.Page, query.PageSize, total);
    }

    private static IQueryable<Vehicle> ApplySorting(IQueryable<Vehicle> vehicles, VehicleQuery query)
    {
        var desc = query.IsDescending();
        IOrderedQueryable<Vehicle> ordered = query.SortBy?.ToLowerInvariant() switch
        {
            "model" => desc ? vehicles.OrderByDescending(v => v.Model) : vehicles.OrderBy(v => v.Model),
            "year" => desc ? vehicles.OrderByDescending(v => v.Year) : vehicles.OrderBy(v => v.Year),
            _ => desc ? vehicles.OrderByDescending(v => v.PlateNumber) : vehicles.OrderBy(v => v.PlateNumber)
        };

        // Id as the tie-breaker keeps the pages stable when two vehicles have the same model or year.
        return desc ? ordered.ThenByDescending(v => v.Id) : ordered.ThenBy(v => v.Id);
    }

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
