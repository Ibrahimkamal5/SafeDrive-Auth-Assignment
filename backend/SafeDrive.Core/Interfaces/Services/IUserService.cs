using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Users;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>User management for the Admin (FR-01, FR-05, FR-06) and each user's own profile (FR-05).</summary>
public interface IUserService
{
    /// <summary>Creates an account with a temporary password; the user must change it at first login (FR-01).</summary>
    Task<UserDto> CreateAsync(CreateUserRequest request, CancellationToken cancellationToken = default);

    /// <summary>Returns one account by id.</summary>
    Task<UserDto> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>Lists accounts with search, role / status filters, sorting and server-side paging (FR-06).</summary>
    Task<PagedResult<UserDto>> SearchAsync(UserQuery query, CancellationToken cancellationToken = default);

    /// <summary>Changes the role of another account (FR-06). <paramref name="actorId"/> is the signed-in Admin.</summary>
    Task<UserDto> ChangeRoleAsync(int actorId, int userId, ChangeRoleRequest request, CancellationToken cancellationToken = default);

    /// <summary>Deactivates or reactivates another account (FR-06). A deactivated user cannot log in.</summary>
    Task<UserDto> ChangeStatusAsync(int actorId, int userId, ChangeStatusRequest request, CancellationToken cancellationToken = default);

    /// <summary>Unlocks an account locked after too many failed logins and clears its failed-attempt count (FR-02).</summary>
    Task<UserDto> UnlockAsync(int userId, CancellationToken cancellationToken = default);

    /// <summary>The Admin edits an account's details, including the driver licence number and join date (FR-05).</summary>
    Task<UserDto> UpdateAsync(int userId, UpdateUserRequest request, CancellationToken cancellationToken = default);

    /// <summary>A user changes their own name and phone number (FR-05).</summary>
    Task<UserDto> UpdateProfileAsync(int userId, UpdateProfileRequest request, CancellationToken cancellationToken = default);

    /// <summary>Sets (or with null removes) the profile photo URL. Returns the account and the previous URL.</summary>
    Task<(UserDto User, string? PreviousPhotoUrl)> SetPhotoAsync(int userId, string? photoUrl, CancellationToken cancellationToken = default);
}
