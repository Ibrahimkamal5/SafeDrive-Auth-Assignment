using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class ScorecardRepository : IScorecardRepository
{
    private readonly AppDbContext _db;

    public ScorecardRepository(AppDbContext db)
    {
        _db = db;
    }

    public Task<User?> GetDriverAsync(int driverId, CancellationToken cancellationToken = default) =>
        _db.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Id == driverId && u.Role.Name == RoleNames.Driver, cancellationToken);

    public async Task<IReadOnlyList<(DateOnly Date, decimal Score)>> GetScoreHistoryAsync(
        int driverId, DateOnly fromDate, CancellationToken cancellationToken = default)
    {
        var rows = await _db.DriverScoreHistory
            .AsNoTracking()
            .Where(h => h.DriverId == driverId && h.Date >= fromDate)
            .Select(h => new { h.Date, h.Score })
            .ToListAsync(cancellationToken);
        return rows.Select(r => (r.Date, r.Score)).ToList();
    }

    public async Task<IReadOnlyList<ScorecardReportData>> GetReportDataAsync(
        int? driverId, DateTime fromUtc, DateTime toUtcExclusive, CancellationToken cancellationToken = default)
    {
        var driverQuery = _db.Users.AsNoTracking().Where(u => u.Role.Name == RoleNames.Driver);
        driverQuery = driverId is int id ? driverQuery.Where(u => u.Id == id) : driverQuery.Where(u => u.IsActive);

        var drivers = await driverQuery
            .OrderBy(u => u.FullName).ThenBy(u => u.Id)
            .Select(u => new { u.Id, u.FullName, u.Email, u.LicenceNumber })
            .ToListAsync(cancellationToken);

        if (drivers.Count == 0)
        {
            return [];
        }

        var ids = drivers.Select(d => d.Id).ToList();

        // Completed trips started in the period: the same trips that make up a score (FR-15, FR-16).
        var trips = await _db.Trips
            .AsNoTracking()
            .Where(t => ids.Contains(t.DriverId)
                        && t.Status == TripStatus.Completed
                        && t.StartedAt >= fromUtc && t.StartedAt < toUtcExclusive
                        && t.Score != null && t.DistanceKm != null)
            .Select(t => new { t.DriverId, Score = t.Score!.Value, Distance = t.DistanceKm!.Value })
            .ToListAsync(cancellationToken);

        var events = await _db.DrivingEvents
            .AsNoTracking()
            .Where(e => ids.Contains(e.Trip.DriverId)
                        && e.OccurredAt >= fromUtc && e.OccurredAt < toUtcExclusive
                        && e.ReviewStatus != ReviewStatus.Dismissed)
            .GroupBy(e => new { e.Trip.DriverId, e.Type })
            .Select(g => new { g.Key.DriverId, g.Key.Type, Count = g.Count() })
            .ToListAsync(cancellationToken);

        var sessions = await _db.CoachingSessions
            .AsNoTracking()
            .Where(c => ids.Contains(c.DriverId) && c.ScheduledAt >= fromUtc && c.ScheduledAt < toUtcExclusive)
            .GroupBy(c => c.DriverId)
            .Select(g => new { DriverId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.DriverId, x => x.Count, cancellationToken);

        var tripsByDriver = trips.ToLookup(t => t.DriverId, t => new TripScoreSample(t.Score, t.Distance));
        var eventsByDriver = events.ToLookup(e => e.DriverId);

        return drivers.Select(d => new ScorecardReportData(
                d.Id,
                d.FullName,
                d.Email,
                d.LicenceNumber,
                tripsByDriver[d.Id].ToList(),
                eventsByDriver[d.Id].ToDictionary(e => e.Type, e => e.Count),
                sessions.GetValueOrDefault(d.Id)))
            .ToList();
    }
}
