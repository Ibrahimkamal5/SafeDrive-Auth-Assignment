using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Notifications;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface INotificationRepository
{
    Task<PagedResult<Notification>> GetForUserAsync(
        int userId,
        NotificationQuery query,
        CancellationToken cancellationToken = default);

    Task<int> GetUnreadCountAsync(
        int userId,
        CancellationToken cancellationToken = default);

    Task<Notification?> GetByIdForUserAsync(
        int notificationId,
        int userId,
        CancellationToken cancellationToken = default);

    Task MarkAllAsReadAsync(
        int userId,
        CancellationToken cancellationToken = default);

    Task<User?> GetUserByIdAsync(
        int userId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<User>> GetActiveUsersInRoleAsync(
        string role,
        CancellationToken cancellationToken = default);

    Task AddAsync(
        Notification notification,
        CancellationToken cancellationToken = default);

    Task AddRangeAsync(
        IEnumerable<Notification> notifications,
        CancellationToken cancellationToken = default);

    Task SaveChangesAsync(
        CancellationToken cancellationToken = default);
}
