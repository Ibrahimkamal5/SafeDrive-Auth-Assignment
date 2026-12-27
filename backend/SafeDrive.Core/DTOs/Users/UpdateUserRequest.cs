using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Users;

/// <summary>
/// Body of <c>PUT /api/users/{id}</c>: the Admin edits an account's details (FR-05, FR-06).
/// Licence number and join date apply to drivers only. Full update: an empty licence number clears it;
/// an empty join date keeps the current one.
/// </summary>
public sealed class UpdateUserRequest
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Full name must be between 3 and 100 characters.")]
    public string FullName { get; set; } = string.Empty;

    [Required, RegularExpression(UserFieldRules.PhonePattern, ErrorMessage = UserFieldRules.PhoneMessage)]
    public string PhoneNumber { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? LicenceNumber { get; set; }

    public DateTime? JoinedAt { get; set; }
}
