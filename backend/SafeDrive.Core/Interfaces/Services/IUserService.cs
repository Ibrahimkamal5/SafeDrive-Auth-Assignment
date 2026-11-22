using SafeDrive.Core.DTOs.Users;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>User management for the Admin (FR-01, FR-06).</summary>
public interface IUserService
{
    /// <summary>Creates an account with a temporary password; the user must change it at first login (FR-01).</summary>
    Task<UserDto> CreateAsync(CreateUserRequest request, CancellationToken cancellationToken = default);

    /// <summary>Returns one account by id.</summary>
    Task<UserDto> GetByIdAsync(int id, CancellationToken cancellationToken = default);
}
