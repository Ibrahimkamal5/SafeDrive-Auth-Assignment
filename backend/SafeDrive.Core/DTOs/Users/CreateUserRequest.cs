using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.Users;

/// <summary>Body of <c>POST /api/users</c> — the Admin creates an account with a temporary password (FR-01).</summary>
public sealed class CreateUserRequest
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Full name must be between 3 and 100 characters.")]
    public string FullName { get; set; } = string.Empty;

    [Required, EmailAddress, MaxLength(256)]
    public string Email { get; set; } = string.Empty;

    [Required, RegularExpression(UserFieldRules.PhonePattern, ErrorMessage = UserFieldRules.PhoneMessage)]
    public string PhoneNumber { get; set; } = string.Empty;

    /// <summary>Admin, SafetyManager or Driver.</summary>
    [Required]
    [AllowedValues(RoleNames.Admin, RoleNames.SafetyManager, RoleNames.Driver,
        ErrorMessage = "Role must be Admin, SafetyManager or Driver.")]
    public string Role { get; set; } = string.Empty;

    /// <summary>Given to the user by the Admin; the user must replace it at first login.</summary>
    [Required, RegularExpression(PasswordPolicy.Pattern, ErrorMessage = PasswordPolicy.ErrorMessage)]
    public string TemporaryPassword { get; set; } = string.Empty;

    /// <summary>Drivers only. Optional at creation; unique when provided.</summary>
    [MaxLength(50)]
    public string? LicenceNumber { get; set; }

    /// <summary>Drivers only. Defaults to today (UTC) when omitted.</summary>
    public DateTime? JoinedAt { get; set; }
}
