using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Auth;

public sealed class RequestPasswordResetRequest
{
    [Required, EmailAddress, MaxLength(256)]
    public string Email { get; set; } = string.Empty;
}
