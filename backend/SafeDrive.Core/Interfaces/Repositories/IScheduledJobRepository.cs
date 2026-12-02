using SafeDrive.Core.DTOs.Jobs;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

/// <summary>Data access for the background jobs (§6.2).</summary>
public interface IScheduledJobRepository
{
    Task<IReadOnlyList<UserContact>> GetActiveUsersInRoleAsync(string roleName, CancellationToken cancellationToken = default);

    /// <summary>Full names of the given drivers that are still active, by id.</summary>
    Task<IReadOnlyDictionary<int, string>> GetActiveDriverNamesAsync(IEnumerable<int> driverIds, CancellationToken cancellationToken = default);

    /// <summary>One row per active driver: score, risk level, completed trips and non-dismissed events between the two times.</summary>
    Task<IReadOnlyList<WeeklyDriverSummary>> GetWeeklyDriverSummariesAsync(DateTime fromUtc, DateTime toUtc, CancellationToken cancellationToken = default);

    /// <summary>Scheduled sessions whose time is before <paramref name="cutoffUtc"/> (tracked, so they can be updated).</summary>
    Task<IReadOnlyList<CoachingSession>> GetOverdueScheduledSessionsAsync(DateTime cutoffUtc, CancellationToken cancellationToken = default);

    Task AddNotificationsAsync(IEnumerable<Notification> notifications, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
