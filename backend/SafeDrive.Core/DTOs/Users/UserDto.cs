using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.Users;

/// <summary>Full account details as seen by the Admin. Never contains the password hash.</summary>
public sealed record UserDto(
    int Id,
    string FullName,
    string Email,
    string PhoneNumber,
    string Role,
    string? PhotoUrl,
    string? LicenceNumber,
    DateTime? JoinedAt,
    decimal? CurrentScore,
    string? RiskLevel,
    bool IsActive,
    bool MustChangePassword,
    DateTime CreatedAt)
{
    /// <summary>Maps a user loaded together with its <see cref="User.Role"/>.</summary>
    public static UserDto From(User user) => new(
        user.Id,
        user.FullName,
        user.Email,
        user.PhoneNumber,
        user.Role.Name,
        user.PhotoUrl,
        user.LicenceNumber,
        user.JoinedAt,
        user.CurrentScore,
        user.RiskLevel?.ToString(),
        user.IsActive,
        user.MustChangePassword,
        user.CreatedAt);
}
