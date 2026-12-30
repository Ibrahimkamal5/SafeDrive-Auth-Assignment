using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Users;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IUserRepository
{
    /// <summary>Finds a user by e-mail (already normalised to lower case), including the role.</summary>
    Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default);

    /// <summary>Finds a user by id, including the role.</summary>
    Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>One page of users with search, filters and sorting, including the role (read-only).</summary>
    Task<PagedResult<User>> SearchAsync(UserQuery query, CancellationToken cancellationToken = default);

    /// <summary>Whether the account is active and its current role name; null if it no longer exists.</summary>
    Task<UserAccessState?> GetAccessStateAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>Number of active accounts with the Admin role.</summary>
    Task<int> CountActiveAdminsAsync(CancellationToken cancellationToken = default);

    /// <summary>True if any account already uses this e-mail (already normalised to lower case).</summary>
    Task<bool> EmailExistsAsync(string email, CancellationToken cancellationToken = default);

    /// <summary>True if any driver (other than <paramref name="excludeUserId"/>) already uses this licence number.</summary>
    Task<bool> LicenceNumberExistsAsync(string licenceNumber, int? excludeUserId = null, CancellationToken cancellationToken = default);

    /// <summary>Ids of the active Admin accounts, used to notify them about locked accounts.</summary>
    Task<IReadOnlyList<int>> GetActiveAdminIdsAsync(CancellationToken cancellationToken = default);

    /// <summary>Queues in-app notifications; they are written by <see cref="SaveChangesAsync"/>.</summary>
    Task AddNotificationsAsync(IEnumerable<Notification> notifications, CancellationToken cancellationToken = default);

    Task AddAsync(User user, CancellationToken cancellationToken = default);

    /// <summary>Sets a password-reset token on an existing user.</summary>
    Task SetPasswordResetTokenAsync(User user, string tokenHash, DateTime expiresAt, CancellationToken cancellationToken = default);

    /// <summary>Atomically consumes a valid reset token, ensuring it can only be used once.</summary>
    Task<bool> ConsumePasswordResetTokenAsync(string tokenHash, string passwordHash, DateTime now, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}

/// <summary>The two facts checked on every authenticated request: is the account active, and what is its role.</summary>
public sealed record UserAccessState(bool IsActive, string Role);
