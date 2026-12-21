using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.AuditLogs;

/// <summary>
/// Query string of <c>GET /api/audit-logs</c>: filters by user, action and date range, newest first, server-side paging.
/// </summary>
public sealed class AuditLogQuery : PagedQuery
{
    /// <summary>Only changes made by this user.</summary>
    [Range(1, int.MaxValue, ErrorMessage = "UserId must be a positive number.")]
    public int? UserId { get; set; }

    /// <summary>Only changes made by background jobs (no user). Cannot be combined with <see cref="UserId"/>.</summary>
    public bool? SystemOnly { get; set; }

    /// <summary>One of the audit actions, for example RoleChanged.</summary>
    [OneOf(
        AuditActions.RoleChanged, AuditActions.UserDeactivated, AuditActions.UserReactivated,
        AuditActions.ScoreRuleChanged, AuditActions.DisputeAccepted, AuditActions.DisputeDismissed,
        AuditActions.CoachingScheduled, AuditActions.CoachingRescheduled, AuditActions.CoachingCompleted,
        AuditActions.CoachingMissed,
        ErrorMessage = "Action is not a known audit action.")]
    public string? Action { get; set; }

    /// <summary>From this moment (inclusive, UTC).</summary>
    public DateTime? From { get; set; }

    /// <summary>Up to this moment (exclusive, UTC).</summary>
    public DateTime? To { get; set; }
}
