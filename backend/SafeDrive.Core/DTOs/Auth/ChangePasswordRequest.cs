using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.Auth;

/// <summary>Body of <c>POST /api/auth/change-password</c>.</summary>
public sealed class ChangePasswordRequest
{
    [Required, MaxLength(PasswordPolicy.MaxLength)]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required, RegularExpression(PasswordPolicy.Pattern, ErrorMessage = PasswordPolicy.ErrorMessage)]
    public string NewPassword { get; set; } = string.Empty;
}
