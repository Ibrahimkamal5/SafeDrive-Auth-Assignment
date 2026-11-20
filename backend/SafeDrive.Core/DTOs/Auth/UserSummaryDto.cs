using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.Auth;

/// <summary>Minimal user information returned after login and by <c>GET /api/auth/me</c>.</summary>
public sealed record UserSummaryDto(
    int Id,
    string FullName,
    string Email,
    string Role,
    string? PhotoUrl,
    bool MustChangePassword)
{
    /// <summary>Maps a user loaded together with its <see cref="User.Role"/>.</summary>
    public static UserSummaryDto From(User user) =>
        new(user.Id, user.FullName, user.Email, user.Role.Name, user.PhotoUrl, user.MustChangePassword);
}
