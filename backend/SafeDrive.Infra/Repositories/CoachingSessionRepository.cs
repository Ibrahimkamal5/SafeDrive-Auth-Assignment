using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Coaching;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class CoachingSessionRepository : ICoachingSessionRepository
{
    private readonly AppDbContext _db;

    public CoachingSessionRepository(AppDbContext db)
    {
        _db = db;
    }

    public Task<User?> GetUserByIdAsync(
        int userId,
        CancellationToken cancellationToken = default)
    {
        return _db.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
    }

    public Task<List<DrivingEvent>> GetEventsByIdsAsync(
        IReadOnlyCollection<int> eventIds,
        CancellationToken cancellationToken = default)
    {
        return _db.DrivingEvents
            .Include(e => e.Trip)
            .Where(e => eventIds.Contains(e.Id))
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(
        CoachingSession session,
        CancellationToken cancellationToken = default)
    {
        await _db.CoachingSessions.AddAsync(session, cancellationToken);
    }

    public Task<CoachingSession?> GetByIdAsync(
        int sessionId,
        CancellationToken cancellationToken = default)
    {
        return _db.CoachingSessions
            .Include(s => s.Driver)
            .Include(s => s.Manager)
            .Include(s => s.Events)
                .ThenInclude(e => e.Trip)
            .FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken);
    }

    public async Task<PagedResult<CoachingSession>> SearchAsync(
        CoachingSessionQuery query,
        CancellationToken cancellationToken = default)
    {
        // Read-only list: no tracking, and split queries so the event collection does not multiply the rows.
        var sessions = _db.CoachingSessions
            .AsNoTracking()
            .AsSplitQuery()
            .Include(s => s.Driver)
            .Include(s => s.Manager)
            .Include(s => s.Events)
                .ThenInclude(e => e.Trip)
            .AsQueryable();

        if (query.DriverId.HasValue)
        {
            sessions = sessions.Where(s => s.DriverId == query.DriverId.Value);
        }

        if (query.Status.HasValue)
        {
            var status = query.Status.Value;
            sessions = sessions.Where(s => s.Status == status);
        }

        if (query.From.HasValue)
        {
            var from = query.From.Value.UtcDateTime;
            sessions = sessions.Where(s => s.ScheduledAt >= from);
        }

        if (query.To.HasValue)
        {
            var to = query.To.Value.UtcDateTime;
            sessions = sessions.Where(s => s.ScheduledAt <= to);
        }

        var totalCount = await sessions.CountAsync(cancellationToken);

        var descending = string.Equals(
            query.SortDirection,
            "desc",
            StringComparison.OrdinalIgnoreCase);

        sessions = descending
            ? sessions.OrderByDescending(s => s.ScheduledAt).ThenByDescending(s => s.Id)
            : sessions.OrderBy(s => s.ScheduledAt).ThenBy(s => s.Id);

        var items = await sessions
            .Skip(query.RowsToSkip())
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<CoachingSession>(
            items,
            query.Page,
            query.PageSize,
            totalCount);
    }

    public async Task AddNotificationAsync(
        Notification notification,
        CancellationToken cancellationToken = default)
    {
        await _db.Notifications.AddAsync(notification, cancellationToken);
    }

    public async Task SaveChangesAsync(
        CancellationToken cancellationToken = default)
    {
        await _db.SaveChangesAsync(cancellationToken);
    }
}
