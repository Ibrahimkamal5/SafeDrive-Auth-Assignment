using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Notifications;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class NotificationRepository : INotificationRepository
{
    private readonly AppDbContext _db;

    public NotificationRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PagedResult<Notification>> GetForUserAsync(
        int userId,
        NotificationQuery query,
        CancellationToken cancellationToken = default)
    {
        var notifications = _db.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId);

        if (query.UnreadOnly)
        {
            notifications = notifications.Where(n => !n.IsRead);
        }

        var totalCount = await notifications.CountAsync(cancellationToken);

        var items = await notifications
            .OrderByDescending(n => n.CreatedAt)
            .ThenByDescending(n => n.Id)
            .Skip(query.RowsToSkip())
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<Notification>(
            items,
            query.Page,
            query.PageSize,
            totalCount);
    }

    public Task<int> GetUnreadCountAsync(
        int userId,
        CancellationToken cancellationToken = default)
    {
        return _db.Notifications
            .AsNoTracking()
            .CountAsync(
                n => n.UserId == userId && !n.IsRead,
                cancellationToken);
    }

    public Task<Notification?> GetByIdForUserAsync(
        int notificationId,
        int userId,
        CancellationToken cancellationToken = default)
    {
        return _db.Notifications
            .FirstOrDefaultAsync(
                n => n.Id == notificationId && n.UserId == userId,
                cancellationToken);
    }

    public async Task MarkAllAsReadAsync(
        int userId,
        CancellationToken cancellationToken = default)
    {
        await _db.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(
                setters => setters.SetProperty(n => n.IsRead, true),
                cancellationToken);
    }

    public Task<User?> GetUserByIdAsync(
        int userId,
        CancellationToken cancellationToken = default)
    {
        return _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(
                u => u.Id == userId,
                cancellationToken);
    }

    public async Task<IReadOnlyList<User>> GetActiveUsersInRoleAsync(
        string role,
        CancellationToken cancellationToken = default)
    {
        return await _db.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .Where(u => u.IsActive && u.Role.Name == role)
            .OrderBy(u => u.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(
        Notification notification,
        CancellationToken cancellationToken = default)
    {
        await _db.Notifications.AddAsync(
            notification,
            cancellationToken);
    }

    public async Task AddRangeAsync(
        IEnumerable<Notification> notifications,
        CancellationToken cancellationToken = default)
    {
        await _db.Notifications.AddRangeAsync(
            notifications,
            cancellationToken);
    }

    public async Task SaveChangesAsync(
        CancellationToken cancellationToken = default)
    {
        await _db.SaveChangesAsync(cancellationToken);
    }
}
