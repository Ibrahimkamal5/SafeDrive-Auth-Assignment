using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Users;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class UserRepository : IUserRepository
{
    private readonly AppDbContext _db;

    public UserRepository(AppDbContext db)
    {
        _db = db;
    }

    public Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default) =>
        _db.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Email == email, cancellationToken);

    public Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
        _db.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

    public async Task<PagedResult<User>> SearchAsync(UserQuery query, CancellationToken cancellationToken = default)
    {
        var users = _db.Users.AsNoTracking().Include(u => u.Role).AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = SearchPattern.Contains(query.Search);
            users = users.Where(u =>
                EF.Functions.ILike(u.FullName, pattern, SearchPattern.Escape) ||
                EF.Functions.ILike(u.Email, pattern, SearchPattern.Escape) ||
                EF.Functions.ILike(u.PhoneNumber, pattern, SearchPattern.Escape));
        }

        if (!string.IsNullOrWhiteSpace(query.Role))
        {
            users = users.Where(u => u.Role.Name == query.Role);
        }

        if (query.IsActive is bool isActive)
        {
            users = users.Where(u => u.IsActive == isActive);
        }

        if (query.IsLocked is bool isLocked)
        {
            // Same rule as LoginLockout.IsLocked: an Admin lock ends by itself after the waiting period.
            var adminLockStart = DateTime.UtcNow - LoginLockout.AdminAutoUnlockAfter;
            users = isLocked
                ? users.Where(u => u.LockedAt != null && (u.Role.Name != RoleNames.Admin || u.LockedAt > adminLockStart))
                : users.Where(u => u.LockedAt == null || (u.Role.Name == RoleNames.Admin && u.LockedAt <= adminLockStart));
        }

        var total = await users.CountAsync(cancellationToken);

        var items = await ApplySorting(users, query)
            .Skip(query.RowsToSkip())
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<User>(items, query.Page, query.PageSize, total);
    }

    public Task<UserAccessState?> GetAccessStateAsync(int id, CancellationToken cancellationToken = default) =>
        _db.Users
            .AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new UserAccessState(u.IsActive, u.Role.Name))
            .FirstOrDefaultAsync(cancellationToken);

    public Task<int> CountActiveAdminsAsync(CancellationToken cancellationToken = default) =>
        _db.Users.CountAsync(u => u.IsActive && u.Role.Name == RoleNames.Admin, cancellationToken);

    public Task<bool> EmailExistsAsync(string email, CancellationToken cancellationToken = default) =>
        _db.Users.AnyAsync(u => u.Email == email, cancellationToken);

    public Task<bool> LicenceNumberExistsAsync(string licenceNumber, int? excludeUserId = null, CancellationToken cancellationToken = default) =>
        _db.Users.AnyAsync(u => u.LicenceNumber == licenceNumber && (excludeUserId == null || u.Id != excludeUserId), cancellationToken);

    public async Task<IReadOnlyList<int>> GetActiveAdminIdsAsync(CancellationToken cancellationToken = default) =>
        await _db.Users
            .AsNoTracking()
            .Where(u => u.IsActive && u.Role.Name == RoleNames.Admin)
            .Select(u => u.Id)
            .ToListAsync(cancellationToken);

    public Task AddNotificationsAsync(IEnumerable<Notification> notifications, CancellationToken cancellationToken = default) =>
        _db.Notifications.AddRangeAsync(notifications, cancellationToken);

    public async Task AddAsync(User user, CancellationToken cancellationToken = default) =>
        await _db.Users.AddAsync(user, cancellationToken);

    public async Task SetPasswordResetTokenAsync(User user, string tokenHash, DateTime expiresAt, CancellationToken cancellationToken = default)
    {
        user.PasswordResetTokenHash = tokenHash;
        user.PasswordResetExpiresAt = expiresAt;
        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> ConsumePasswordResetTokenAsync(
        string tokenHash,
        string passwordHash,
        DateTime now,
        CancellationToken cancellationToken = default)
    {
        var updated = await _db.Users
            .Where(user => user.PasswordResetTokenHash == tokenHash
                && user.PasswordResetExpiresAt > now)
            .ExecuteUpdateAsync(update => update
                .SetProperty(user => user.PasswordHash, passwordHash)
                .SetProperty(user => user.PasswordResetTokenHash, (string?)null)
                .SetProperty(user => user.PasswordResetExpiresAt, (DateTime?)null)
                .SetProperty(user => user.MustChangePassword, false)
                .SetProperty(user => user.FailedLoginCount, 0)
                .SetProperty(user => user.LockedAt, (DateTime?)null), cancellationToken);

        return updated == 1;
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);

    /// <summary>Sorts by the requested column; the id breaks ties in the same direction, so paging is stable
    /// and a descending list is the exact reverse of the ascending one.</summary>
    private static IQueryable<User> ApplySorting(IQueryable<User> users, UserQuery query)
    {
        var desc = query.IsDescending();
        IOrderedQueryable<User> ordered = query.SortBy?.ToLowerInvariant() switch
        {
            "email" => desc ? users.OrderByDescending(u => u.Email) : users.OrderBy(u => u.Email),
            "role" => desc ? users.OrderByDescending(u => u.Role.Name) : users.OrderBy(u => u.Role.Name),
            "createdat" => desc ? users.OrderByDescending(u => u.CreatedAt) : users.OrderBy(u => u.CreatedAt),
            "score" => desc ? users.OrderByDescending(u => u.CurrentScore) : users.OrderBy(u => u.CurrentScore),
            _ => desc ? users.OrderByDescending(u => u.FullName) : users.OrderBy(u => u.FullName)
        };

        return desc ? ordered.ThenByDescending(u => u.Id) : ordered.ThenBy(u => u.Id);
    }
}
