using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Users;

namespace SafeDrive.Core.DTOs.Auth;

public sealed class RegisterRequest
{
    [Required(ErrorMessage = "Full name is required.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Full name must be between 3 and 100 characters.")]
    public string FullName { get; set; } = string.Empty;

    [Required, EmailAddress, MaxLength(256)]
    public string Email { get; set; } = string.Empty;

    [Required, RegularExpression(UserFieldRules.PhonePattern, ErrorMessage = UserFieldRules.PhoneMessage)]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required, RegularExpression(PasswordPolicy.Pattern, ErrorMessage = PasswordPolicy.ErrorMessage)]
    public string Password { get; set; } = string.Empty;

    [Required, Compare(nameof(Password), ErrorMessage = "Passwords do not match.")]
    public string ConfirmPassword { get; set; } = string.Empty;
}
