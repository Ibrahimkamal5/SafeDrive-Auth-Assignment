using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.Users;

/// <summary>Query string of <c>GET /api/users</c> (FR-06).</summary>
public sealed class UserQuery : PagedQuery
{
    /// <summary>Matches full name, e-mail or phone (case-insensitive, contains).</summary>
    [MaxLength(100)]
    public string? Search { get; set; }

    /// <summary>Admin, SafetyManager or Driver.</summary>
    [AllowedValues(null, RoleNames.Admin, RoleNames.SafetyManager, RoleNames.Driver,
        ErrorMessage = "Role must be Admin, SafetyManager or Driver.")]
    public string? Role { get; set; }

    /// <summary>true = active accounts only, false = deactivated only, empty = all.</summary>
    public bool? IsActive { get; set; }

    /// <summary>true = accounts locked after failed logins only, false = unlocked only, empty = all (FR-02).</summary>
    public bool? IsLocked { get; set; }

    /// <summary>name (default), email, role, createdAt or score.</summary>
    [OneOf("name", "email", "role", "createdAt", "score",
        ErrorMessage = "SortBy must be name, email, role, createdAt or score.")]
    public string? SortBy { get; set; }

    /// <summary>asc (default) or desc.</summary>
    [OneOf("asc", "desc", ErrorMessage = "SortDirection must be asc or desc.")]
    public string? SortDirection { get; set; }

    /// <summary>A method, not a property, so it does not show up as a query parameter in Swagger.</summary>
    public bool IsDescending() => string.Equals(SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
}
