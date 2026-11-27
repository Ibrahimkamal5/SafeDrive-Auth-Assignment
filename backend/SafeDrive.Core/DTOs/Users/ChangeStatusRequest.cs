using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Users;

/// <summary>Body of <c>PUT /api/users/{id}/status</c>: deactivate (false) or reactivate (true) an account (FR-06).</summary>
public sealed class ChangeStatusRequest
{
    [Required]
    public bool? IsActive { get; set; }
}
