using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class DriverScoreRepository : IDriverScoreRepository
{
    private readonly AppDbContext _db;

    public DriverScoreRepository(AppDbContext db)
    {
        _db = db;
    }

    // Tracked on purpose: the service sets CurrentScore and RiskLevel and then saves.
    public Task<User?> GetDriverAsync(int driverId, CancellationToken cancellationToken = default) =>
        _db.Users.FirstOrDefaultAsync(u => u.Id == driverId && u.Role.Name == RoleNames.Driver, cancellationToken);

    public async Task<IReadOnlyList<User>> GetAllDriversAsync(CancellationToken cancellationToken = default) =>
        await _db.Users
            .Where(u => u.Role.Name == RoleNames.Driver)
            .OrderBy(u => u.Id)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<TripScoreSample>> GetCompletedTripSamplesAsync(
        int driverId, DateTime since, CancellationToken cancellationToken = default)
    {
        var rows = await _db.Trips
            .AsNoTracking()
            .Where(t => t.DriverId == driverId
                        && t.Status == TripStatus.Completed
                        && t.EndedAt != null && t.EndedAt >= since
                        && t.Score != null && t.DistanceKm != null)
            .Select(t => new { Score = t.Score!.Value, Distance = t.DistanceKm!.Value })
            .ToListAsync(cancellationToken);

        return rows.Select(r => new TripScoreSample(r.Score, r.Distance)).ToList();
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
