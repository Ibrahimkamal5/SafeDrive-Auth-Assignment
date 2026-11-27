using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.Users;

/// <summary>Body of <c>PUT /api/users/{id}/role</c> (FR-06).</summary>
public sealed class ChangeRoleRequest
{
    [Required]
    [AllowedValues(RoleNames.Admin, RoleNames.SafetyManager, RoleNames.Driver,
        ErrorMessage = "Role must be Admin, SafetyManager or Driver.")]
    public string Role { get; set; } = string.Empty;
}
