using SafeDrive.Core.Common;
using SafeDrive.Core.Enums;

namespace SafeDrive.Core.DTOs.Coaching;

/// <summary>Filters for <c>GET /api/coaching-sessions</c>. A driver always gets only their own sessions.</summary>
public sealed class CoachingSessionQuery : PagedQuery
{
    public int? DriverId { get; set; }

    /// <summary>Scheduled, Completed or Missed (an unknown value returns 400).</summary>
    public CoachingSessionStatus? Status { get; set; }

    public DateTimeOffset? From { get; set; }

    public DateTimeOffset? To { get; set; }

    /// <summary>Only <c>scheduledAt</c> for now (see docs/API-CONTRACT.md).</summary>
    public string SortBy { get; set; } = "scheduledAt";

    /// <summary><c>asc</c> or <c>desc</c>.</summary>
    public string SortDirection { get; set; } = "asc";
}
