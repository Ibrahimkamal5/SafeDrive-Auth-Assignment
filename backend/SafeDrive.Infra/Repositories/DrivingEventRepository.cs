
using Microsoft.EntityFrameworkCore;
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

    public Task SaveChangesAsync(
        CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
