using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Users;

/// <summary>
/// Body of <c>PUT /api/profile</c>: what every user may change on their own account (FR-05).
/// E-mail, role, licence number and join date are managed by the Admin.
/// </summary>
public sealed class UpdateProfileRequest
{
    [Required, StringLength(100, MinimumLength = 3)]
    public string FullName { get; set; } = string.Empty;

    [Required, RegularExpression(UserFieldRules.PhonePattern, ErrorMessage = UserFieldRules.PhoneMessage)]
    public string PhoneNumber { get; set; } = string.Empty;
}
