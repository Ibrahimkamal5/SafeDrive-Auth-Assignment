using SafeDrive.Core.DTOs.Auth;

namespace SafeDrive.Core.Interfaces.Services;

public interface IAuthService
{
    /// <summary>Checks the credentials and returns a JWT (FR-02). Deactivated accounts cannot log in (FR-06).</summary>
    Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);

    /// <summary>Returns the signed-in user.</summary>
    Task<UserSummaryDto> GetCurrentUserAsync(int userId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Replaces the signed-in user's password, clears <c>MustChangePassword</c> (FR-01) and returns
    /// a fresh token that no longer carries the "password change required" flag.
    /// </summary>
    Task<LoginResponse> ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken cancellationToken = default);
}
