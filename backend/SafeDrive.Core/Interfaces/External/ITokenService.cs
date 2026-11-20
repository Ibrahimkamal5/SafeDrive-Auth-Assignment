using SafeDrive.Core.DTOs.Auth;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.External;

/// <summary>Issues the JWT used by every protected endpoint (FR-02).</summary>
public interface ITokenService
{
    /// <param name="user">User loaded together with its <see cref="User.Role"/>.</param>
    AccessToken CreateAccessToken(User user);
}
