namespace SafeDrive.Core.DTOs.Drivers;

/// <summary>Query string of <c>GET /api/drivers/{driverId}/score-history</c> (FR-18).</summary>
public sealed class ScoreHistoryQuery
{
    /// <summary>Days returned when no range is given: the last 8 weeks, today included.</summary>
    public const int DefaultDays = 56;

    /// <summary>The longest range one request may ask for.</summary>
    public const int MaxDays = 366;

    /// <summary>First day (UTC, yyyy-MM-dd). Default: 55 days before <see cref="To"/>.</summary>
    public DateOnly? From { get; set; }

    /// <summary>Last day (UTC, yyyy-MM-dd). Default: today.</summary>
    public DateOnly? To { get; set; }
}
