using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class DashboardRepository : IDashboardRepository
{
    private readonly AppDbContext _db;

    public DashboardRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<(int Count, decimal? AverageScore)> GetActiveDriversAsync(
        DateTime activeSinceUtc, CancellationToken cancellationToken = default)
    {
        var activeDrivers = _db.Users
            .AsNoTracking()
            .Where(u => u.IsActive
                        && u.Role.Name == RoleNames.Driver
                        && _db.Trips.Any(t => t.DriverId == u.Id && t.StartedAt >= activeSinceUtc));

        var count = await activeDrivers.CountAsync(cancellationToken);
        var average = await activeDrivers.AverageAsync(u => u.CurrentScore, cancellationToken);
        return (count, average);
    }

    public Task<int> CountHighRiskDriversAsync(CancellationToken cancellationToken = default) =>
        _db.Users
            .AsNoTracking()
            .CountAsync(u => u.IsActive && u.Role.Name == RoleNames.Driver && u.RiskLevel == RiskLevel.High, cancellationToken);

    public Task<int> CountEventsSinceAsync(DateTime sinceUtc, CancellationToken cancellationToken = default) =>
        _db.DrivingEvents
            .AsNoTracking()
            .CountAsync(e => e.OccurredAt >= sinceUtc && e.ReviewStatus != ReviewStatus.Dismissed, cancellationToken);

    public Task<int> CountTripsInProgressAsync(CancellationToken cancellationToken = default) =>
        _db.Trips.AsNoTracking().CountAsync(t => t.Status == TripStatus.InProgress, cancellationToken);

    public Task<int> CountOpenDisputesAsync(CancellationToken cancellationToken = default) =>
        _db.DrivingEvents.AsNoTracking().CountAsync(e => e.ReviewStatus == ReviewStatus.Disputed, cancellationToken);

    public async Task<IReadOnlyList<(DateOnly Date, decimal Score)>> GetScoreHistoryAsync(
        DateOnly fromDate, CancellationToken cancellationToken = default)
    {
        var rows = await _db.DriverScoreHistory
            .AsNoTracking()
            .Where(h => h.Date >= fromDate)
            .Select(h => new { h.Date, h.Score })
            .ToListAsync(cancellationToken);
        return rows.Select(r => (r.Date, r.Score)).ToList();
    }

    public async Task<IReadOnlyDictionary<DrivingEventType, int>> CountEventsByTypeAsync(
        DateTime sinceUtc, int? driverId = null, CancellationToken cancellationToken = default)
    {
        var events = _db.DrivingEvents
            .AsNoTracking()
            .Where(e => e.OccurredAt >= sinceUtc && e.ReviewStatus != ReviewStatus.Dismissed);

        if (driverId is int id)
        {
            events = events.Where(e => e.Trip.DriverId == id);
        }

        return await events
            .GroupBy(e => e.Type)
            .Select(g => new { Type = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Type, x => x.Count, cancellationToken);
    }
}
