using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.DTOs.Jobs;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>
/// The work behind the background jobs (§6.2). Hangfire calls these methods on a schedule or when an Admin
/// triggers them; they contain only business logic and can be called directly as well.
/// </summary>
public interface IScheduledJobService
{
    /// <summary>Nightly: recalculates every driver (FR-16, FR-17), then notifies safety managers about drivers who became High.</summary>
    Task<ScoreJobResult> RecalculateScoresAndFlagHighRiskAsync(CancellationToken cancellationToken = default);

    /// <summary>Sunday morning: emails each active driver a summary of the last 7 days.</summary>
    Task<EmailJobResult> SendWeeklyScorecardsAsync(CancellationToken cancellationToken = default);

    /// <summary>Marks Scheduled coaching sessions more than <see cref="SafeDrive.Core.Jobs.ScheduledJobService.MissedSessionGrace"/> past their time as Missed (FR-23).</summary>
    Task<int> MarkOverdueSessionsMissedAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Recalculates one driver (queued when a trip ends or an event is dismissed, FR-18) and notifies the Safety
    /// Managers when the driver has just become High risk (FR-24). Returns null when the driver no longer exists
    /// (the job then ends without retrying).
    /// </summary>
    Task<DriverScoreDto?> RecalculateDriverAsync(int driverId, CancellationToken cancellationToken = default);
}
