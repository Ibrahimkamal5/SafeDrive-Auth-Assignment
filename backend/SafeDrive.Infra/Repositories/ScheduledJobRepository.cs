using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Jobs;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class ScheduledJobRepository : IScheduledJobRepository
{
    private readonly AppDbContext _db;

    public ScheduledJobRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<UserContact>> GetActiveUsersInRoleAsync(string roleName, CancellationToken cancellationToken = default) =>
        await _db.Users
            .AsNoTracking()
            .Where(u => u.IsActive && u.Role.Name == roleName)
            .OrderBy(u => u.Id)
            .Select(u => new UserContact(u.Id, u.FullName, u.Email))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyDictionary<int, string>> GetActiveDriverNamesAsync(
        IEnumerable<int> driverIds, CancellationToken cancellationToken = default)
    {
        var ids = driverIds.Distinct().ToList();
        return await _db.Users
            .AsNoTracking()
            .Where(u => ids.Contains(u.Id) && u.IsActive && u.Role.Name == RoleNames.Driver)
            .ToDictionaryAsync(u => u.Id, u => u.FullName, cancellationToken);
    }

    public async Task<IReadOnlyList<WeeklyDriverSummary>> GetWeeklyDriverSummariesAsync(
        DateTime fromUtc, DateTime toUtc, CancellationToken cancellationToken = default)
    {
        var drivers = await _db.Users
            .AsNoTracking()
            .Where(u => u.IsActive && u.Role.Name == RoleNames.Driver)
            .OrderBy(u => u.Id)
            .Select(u => new { u.Id, u.FullName, u.Email, u.CurrentScore, u.RiskLevel })
            .ToListAsync(cancellationToken);

        var trips = await _db.Trips
            .AsNoTracking()
            .Where(t => t.Status == TripStatus.Completed && t.EndedAt >= fromUtc && t.EndedAt < toUtc)
            .GroupBy(t => t.DriverId)
            .Select(g => new { DriverId = g.Key, Count = g.Count(), Distance = g.Sum(t => t.DistanceKm ?? 0) })
            .ToDictionaryAsync(x => x.DriverId, cancellationToken);

        // Dismissed events were removed from the score after a dispute (FR-21), so they are not reported.
        var events = await _db.DrivingEvents
            .AsNoTracking()
            .Where(e => e.OccurredAt >= fromUtc && e.OccurredAt < toUtc && e.ReviewStatus != ReviewStatus.Dismissed)
            .GroupBy(e => new { e.Trip.DriverId, e.Type })
            .Select(g => new { g.Key.DriverId, g.Key.Type, Count = g.Count() })
            .ToListAsync(cancellationToken);
        var eventsByDriver = events.ToLookup(e => e.DriverId);

        return drivers.Select(d =>
        {
            trips.TryGetValue(d.Id, out var t);
            return new WeeklyDriverSummary(
                d.Id, d.FullName, d.Email, d.CurrentScore, d.RiskLevel,
                t?.Count ?? 0, t?.Distance ?? 0,
                eventsByDriver[d.Id].Select(e => new EventTypeCount(e.Type, e.Count)).ToList());
        }).ToList();
    }

    // Tracked on purpose: the job sets Status = Missed and then saves.
    public async Task<IReadOnlyList<CoachingSession>> GetOverdueScheduledSessionsAsync(
        DateTime cutoffUtc, CancellationToken cancellationToken = default) =>
        await _db.CoachingSessions
            .Where(s => s.Status == CoachingSessionStatus.Scheduled && s.ScheduledAt < cutoffUtc)
            .OrderBy(s => s.ScheduledAt)
            .ToListAsync(cancellationToken);

    public Task AddNotificationsAsync(IEnumerable<Notification> notifications, CancellationToken cancellationToken = default) =>
        _db.Notifications.AddRangeAsync(notifications, cancellationToken);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
