using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Search;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

/// <summary>Top-bar search (#81). Matches use ILIKE "contains" with the same escaping as the list searches.</summary>
public sealed class SearchRepository : ISearchRepository
{
    private readonly AppDbContext _db;

    public SearchRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<SearchDriverHit>> FindDriversAsync(
        string text, int take, CancellationToken cancellationToken = default)
    {
        var pattern = SearchPattern.Contains(text);
        return await _db.Users
            .AsNoTracking()
            .Where(u => u.Role.Name == RoleNames.Driver &&
                        (EF.Functions.ILike(u.FullName, pattern, SearchPattern.Escape) ||
                         EF.Functions.ILike(u.Email, pattern, SearchPattern.Escape) ||
                         EF.Functions.ILike(u.LicenceNumber!, pattern, SearchPattern.Escape)))
            .OrderByDescending(u => u.IsActive)
            .ThenBy(u => u.FullName)
            .Take(take)
            .Select(u => new SearchDriverHit(u.Id, u.FullName, u.Email, u.LicenceNumber, u.RiskLevel))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<SearchTripHit>> FindTripsAsync(
        string text, int? driverId, int take, CancellationToken cancellationToken = default)
    {
        var pattern = SearchPattern.Contains(text);
        var tripId = int.TryParse(text.Trim().TrimStart('#'), out var id) ? id : (int?)null;

        var trips = _db.Trips.AsNoTracking();
        if (driverId is int ownerId)
        {
            trips = trips.Where(t => t.DriverId == ownerId);
        }

        return await trips
            .Where(t => (tripId != null && t.Id == tripId) ||
                        EF.Functions.ILike(t.Driver.FullName, pattern, SearchPattern.Escape) ||
                        EF.Functions.ILike(t.Vehicle.PlateNumber, pattern, SearchPattern.Escape))
            .OrderByDescending(t => tripId != null && t.Id == tripId)   // an exact trip number first
            .ThenByDescending(t => t.StartedAt)
            .Take(take)
            .Select(t => new SearchTripHit(t.Id, t.Driver.FullName, t.Vehicle.PlateNumber, t.StartedAt, t.Status, t.Score))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<SearchVehicleHit>> FindVehiclesAsync(
        string text, int take, CancellationToken cancellationToken = default)
    {
        var pattern = SearchPattern.Contains(text);
        return await _db.Vehicles
            .AsNoTracking()
            .Where(v => EF.Functions.ILike(v.PlateNumber, pattern, SearchPattern.Escape) ||
                        EF.Functions.ILike(v.Model, pattern, SearchPattern.Escape))
            .OrderBy(v => v.PlateNumber)
            .Take(take)
            .Select(v => new SearchVehicleHit(v.Id, v.PlateNumber, v.Model, v.Type))
            .ToListAsync(cancellationToken);
    }
}
