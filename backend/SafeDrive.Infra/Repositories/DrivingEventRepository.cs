
using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class DrivingEventRepository : IDrivingEventRepository
{
    private readonly AppDbContext _db;

    public DrivingEventRepository(AppDbContext db)
    {
        _db = db;
    }

    // Tracked on purpose: the service changes the review status and then calls SaveChangesAsync.
    public Task<DrivingEvent?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default) =>
        _db.DrivingEvents
            .Include(e => e.Trip)
            .FirstOrDefaultAsync(e => e.Id == id, cancellationToken);

    public Task<DrivingEvent?> GetByIdWithTripEventsAsync(
        int id,
        CancellationToken cancellationToken = default) =>
        _db.DrivingEvents
            .Include(e => e.Trip)
                .ThenInclude(t => t.Events)
            .FirstOrDefaultAsync(e => e.Id == id, cancellationToken);

    public Task<string?> GetUserFullNameAsync(
        int userId,
        CancellationToken cancellationToken = default) =>
        _db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.FullName)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<PagedResult<DrivingEvent>> SearchAsync(
        DrivingEventQuery query,
        CancellationToken cancellationToken = default)
    {
        IQueryable<DrivingEvent> events = _db.DrivingEvents
            .AsNoTracking()
            .Include(e => e.Trip)
            .Include(e => e.ReviewedBy);

        if (query.DriverId.HasValue)
        {
            events = events.Where(e => e.Trip.DriverId == query.DriverId.Value);
        }

        if (query.TripId.HasValue)
        {
            events = events.Where(e => e.TripId == query.TripId.Value);
        }

        if (query.Type.HasValue)
        {
            events = events.Where(e => e.Type == query.Type.Value);
        }

        if (query.Severity.HasValue)
        {
            events = events.Where(e => e.Severity == query.Severity.Value);
        }

        if (query.ReviewStatus.HasValue)
        {
            events = events.Where(e => e.ReviewStatus == query.ReviewStatus.Value);
        }

        if (query.From.HasValue)
        {
            var from = query.From.Value.UtcDateTime;
            events = events.Where(e => e.OccurredAt >= from);
        }

        if (query.To.HasValue)
        {
            var to = query.To.Value.UtcDateTime;
            events = events.Where(e => e.OccurredAt <= to);
        }

        var totalCount = await events.CountAsync(cancellationToken);

        IOrderedQueryable<DrivingEvent> orderedEvents;

        if (query.SortBy.Equals("severity", StringComparison.OrdinalIgnoreCase))
        {
            orderedEvents = query.SortDirection.Equals(
                "desc", StringComparison.OrdinalIgnoreCase)
                ? events.OrderByDescending(e => e.Severity)
                    .ThenByDescending(e => e.Id)
                : events.OrderBy(e => e.Severity)
                    .ThenBy(e => e.Id);
        }
        else
        {
            orderedEvents = query.SortDirection.Equals(
                "desc", StringComparison.OrdinalIgnoreCase)
                ? events.OrderByDescending(e => e.OccurredAt)
                    .ThenByDescending(e => e.Id)
                : events.OrderBy(e => e.OccurredAt)
                    .ThenBy(e => e.Id);
        }

        var items = await orderedEvents
            .Skip(query.RowsToSkip())
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<DrivingEvent>(
            items,
            query.Page,
            query.PageSize,
            totalCount);
    }

    public Task SaveChangesAsync(
        CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
