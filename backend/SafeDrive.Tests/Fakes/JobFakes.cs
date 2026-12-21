using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.DTOs.Jobs;
using SafeDrive.Core.DTOs.Notifications;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Tests.Fakes;

/// <summary>Returns prepared recalculation results; an unknown driver throws like the real service.</summary>
internal sealed class FakeDriverScoreService : IDriverScoreService
{
    public Dictionary<int, DriverScoreDto> Results { get; } = new();

    public Task<DriverScoreDto> RecalculateDriverAsync(int driverId, CancellationToken cancellationToken = default) =>
        Results.TryGetValue(driverId, out var result)
            ? Task.FromResult(result)
            : throw new NotFoundException($"Driver {driverId} was not found.");

    public Task<IReadOnlyList<DriverScoreDto>> RecalculateAllDriversAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<DriverScoreDto>>(Results.Values.ToList());

    public Task<IReadOnlyList<ScoreHistoryPointDto>> GetHistoryAsync(
        int driverId, ScoreHistoryQuery query, int? onlyForDriverId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();
}

/// <summary>Knows the names of the active drivers only.</summary>
internal sealed class FakeScheduledJobRepository : IScheduledJobRepository
{
    public Dictionary<int, string> ActiveDrivers { get; } = new();

    public Task<IReadOnlyDictionary<int, string>> GetActiveDriverNamesAsync(
        IEnumerable<int> driverIds, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyDictionary<int, string>>(
            driverIds.Where(ActiveDrivers.ContainsKey).ToDictionary(id => id, id => ActiveDrivers[id]));

    public Task<IReadOnlyList<WeeklyDriverSummary>> GetWeeklyDriverSummariesAsync(
        DateTime fromUtc, DateTime toUtc, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    /// <summary>Sessions the job will find overdue.</summary>
    public List<CoachingSession> OverdueSessions { get; } = [];

    public int Saves { get; private set; }

    public Task<IReadOnlyList<CoachingSession>> GetOverdueScheduledSessionsAsync(
        DateTime cutoffUtc, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<CoachingSession>>(OverdueSessions.Where(s => s.ScheduledAt < cutoffUtc).ToList());

    public Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        Saves++;
        return Task.CompletedTask;
    }
}

internal sealed class NullEmailSender : IEmailSender
{
    public Task SendAsync(string to, string subject, string htmlBody, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;
}

/// <summary>Records role notifications; pretends there are two Safety Managers who both get an email.</summary>
internal sealed class RecordingNotificationService : INotificationService
{
    public List<(string Role, string Title, string Message, string? Link)> RoleNotifications { get; } = [];

    public Task<NotificationDispatchResult> NotifyRoleAsync(
        string role, string title, string message, string? link, CancellationToken cancellationToken = default)
    {
        RoleNotifications.Add((role, title, message, link));
        return Task.FromResult(new NotificationDispatchResult(2, 2, 0));
    }

    public Task NotifyAsync(int userId, string title, string message, string? link, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;

    public Task<PagedResult<NotificationDto>> GetForUserAsync(
        int userId, NotificationQuery query, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<int> GetUnreadCountAsync(int userId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task MarkAsReadAsync(int notificationId, int userId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task MarkAllAsReadAsync(int userId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();
}
