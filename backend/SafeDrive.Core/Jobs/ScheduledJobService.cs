
using System.Globalization;
using System.Net;
using System.Text;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.DTOs.Jobs;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Jobs;

/// <summary>
/// Business logic of the background jobs (brief §6.2, issue #23). Scheduling and retries are Hangfire's job;
/// this class only decides what each run does. Email failures are counted in the result instead of failing
/// the whole run, because a retry would recalculate and notify again.
/// </summary>
public sealed class ScheduledJobService : IScheduledJobService
{
    /// <summary>A Scheduled session this long after its time is considered Missed.</summary>
    public static readonly TimeSpan MissedSessionGrace = TimeSpan.FromHours(24);

    private const string ScoreFormat = "0.##";

    private readonly IDriverScoreService _driverScores;
    private readonly IScheduledJobRepository _repository;
    private readonly IEmailSender _email;
    private readonly INotificationService _notifications;
    private readonly IAuditLogService _auditLog;
    private readonly IBadgeService _badges;

    public ScheduledJobService(
        IDriverScoreService driverScores,
        IScheduledJobRepository repository,
        IEmailSender email,
        INotificationService notifications,
        IAuditLogService auditLog,
        IBadgeService badges)
    {
        _driverScores = driverScores;
        _repository = repository;
        _email = email;
        _notifications = notifications;
        _auditLog = auditLog;
        _badges = badges;
    }

    public async Task<ScoreJobResult> RecalculateScoresAndFlagHighRiskAsync(
        CancellationToken cancellationToken = default)
    {
        var results = await _driverScores.RecalculateAllDriversAsync(
            cancellationToken);

        var flag = await FlagHighRiskAsync(results, cancellationToken);

        // Brief §10.1: badges are awarded in the nightly job, from the scores just saved.
        var badges = await _badges.AwardBadgesAsync(DateTime.UtcNow, cancellationToken);

        return new ScoreJobResult(
            results.Count,
            flag.Flagged,
            flag.NotificationsCreated,
            flag.EmailsSent,
            flag.EmailsFailed,
            badges.Total);
    }

    public async Task<EmailJobResult> SendWeeklyScorecardsAsync(CancellationToken cancellationToken = default)
    {
        var toUtc = DateTime.UtcNow;
        var fromUtc = toUtc.AddDays(-7);
        var drivers = await _repository.GetWeeklyDriverSummariesAsync(fromUtc, toUtc, cancellationToken);

        var sent = 0;
        var failed = 0;
        foreach (var driver in drivers)
        {
            try
            {
                await _email.SendAsync(driver.Email, "Your SafeDrive weekly scorecard",
                    BuildScorecardEmail(driver, fromUtc, toUtc), cancellationToken);
                sent++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                failed++;
            }
        }

        return new EmailJobResult(drivers.Count, sent, failed);
    }

    public async Task<int> MarkOverdueSessionsMissedAsync(
        CancellationToken cancellationToken = default)
    {
        var sessions = await _repository.GetOverdueScheduledSessionsAsync(
            DateTime.UtcNow - MissedSessionGrace,
            cancellationToken);

        if (sessions.Count == 0)
        {
            return 0;
        }

        foreach (var session in sessions)
        {
            session.Status = CoachingSessionStatus.Missed;

            // No user made this change: the job did, so the audit row has no user (brief §10.1).
            _auditLog.Record(null, AuditActions.CoachingMissed, AuditEntities.CoachingSession, session.Id, new
            {
                topic = session.Topic,
                scheduledAt = session.ScheduledAt,
                reason = "Not completed within 24 hours of its time"
            });
        }

        await _repository.SaveChangesAsync(cancellationToken);

        foreach (var session in sessions)
        {
            await _notifications.NotifyAsync(
                session.DriverId,
                "Coaching session missed",
                $"The coaching session \"{session.Topic}\" on {FleetTime.Format(session.ScheduledAt)} was marked as missed.",
                $"/coaching-sessions/{session.Id}",
                cancellationToken);
        }

        return sessions.Count;
    }

    public async Task<DriverScoreDto?> RecalculateDriverAsync(
        int driverId,
        CancellationToken cancellationToken = default)
    {
        DriverScoreDto result;
        try
        {
            result = await _driverScores.RecalculateDriverAsync(
                driverId,
                cancellationToken);
        }
        catch (NotFoundException)
        {
            return null;   // the account was removed after the job was queued: nothing to do
        }

        // FR-24: a driver can turn High risk right after a trip ends or an event is dismissed. The nightly job
        // would then see the driver as High already and stay silent, so the managers are told here.
        await FlagHighRiskAsync([result], cancellationToken);
        return result;
    }

    /// <summary>
    /// "Flag high-risk drivers" (brief §6.2): notifies every Safety Manager (in-app + email) about each active
    /// driver whose risk level has just become High.
    /// </summary>
    private async Task<HighRiskFlagResult> FlagHighRiskAsync(
        IEnumerable<DriverScoreDto> results,
        CancellationToken cancellationToken)
    {
        var turnedHigh = results
            .Where(r => r.BecameHighRisk)
            .ToList();

        if (turnedHigh.Count == 0)
        {
            return HighRiskFlagResult.None;
        }

        // Only active drivers are reported; a deactivated account no longer drives.
        var names = await _repository.GetActiveDriverNamesAsync(
            turnedHigh.Select(r => r.DriverId),
            cancellationToken);

        var flagged = turnedHigh
            .Where(r => names.ContainsKey(r.DriverId))
            .ToList();

        var notificationsCreated = 0;
        var emailsSent = 0;
        var emailsFailed = 0;

        foreach (var driver in flagged)
        {
            var dispatch = await _notifications.NotifyRoleAsync(
                RoleNames.SafetyManager,
                "Driver at high risk",
                $"{names[driver.DriverId]}'s 30-day score dropped to {FormatScore(driver.Score)}. Consider scheduling a coaching session.",
                $"/drivers/{driver.DriverId}",
                cancellationToken);

            notificationsCreated += dispatch.NotificationsCreated;
            emailsSent += dispatch.EmailsSent;
            emailsFailed += dispatch.EmailsFailed;
        }

        return new HighRiskFlagResult(flagged.Count, notificationsCreated, emailsSent, emailsFailed);
    }

    private sealed record HighRiskFlagResult(int Flagged, int NotificationsCreated, int EmailsSent, int EmailsFailed)
    {
        public static HighRiskFlagResult None { get; } = new(0, 0, 0, 0);
    }

    // ---------------------------------------------------------------- helpers

    private static string FormatScore(decimal? score) =>
        score?.ToString(ScoreFormat, CultureInfo.InvariantCulture) ?? "No data";

    private static string H(string text) => WebUtility.HtmlEncode(text);

    private static string BuildScorecardEmail(
        WeeklyDriverSummary d,
        DateTime fromUtc,
        DateTime toUtc)
    {
        var html = new StringBuilder();
        html.AppendLine($"<h2>Hello {H(d.FullName)},</h2>");
        html.AppendLine($"<p>Here is your SafeDrive scorecard for {fromUtc:yyyy-MM-dd} to {toUtc:yyyy-MM-dd}.</p>");
        html.AppendLine("<table border=\"1\" cellpadding=\"6\" cellspacing=\"0\">");
        html.AppendLine($"<tr><th align=\"left\">30-day score</th><td>{FormatScore(d.CurrentScore)}</td></tr>");
        html.AppendLine($"<tr><th align=\"left\">Risk level</th><td>{d.RiskLevel?.ToString() ?? "No data"}</td></tr>");
        html.AppendLine($"<tr><th align=\"left\">Trips this week</th><td>{d.TripsCompleted}</td></tr>");
        html.AppendLine($"<tr><th align=\"left\">Distance this week</th><td>{d.DistanceKm.ToString("0.#", CultureInfo.InvariantCulture)} km</td></tr>");
        html.AppendLine("</table>");

        if (d.EventsByType.Count == 0)
        {
            html.AppendLine("<p>No driving events this week. Well done!</p>");
        }
        else
        {
            html.AppendLine("<p>Driving events this week:</p><ul>");
            foreach (var e in d.EventsByType.OrderByDescending(e => e.Count))
            {
                html.AppendLine($"<li>{EventLabels.Of(e.Type)}: {e.Count}</li>");
            }

            html.AppendLine("</ul>");
        }

        html.AppendLine("<p>Drive safely,<br/>SafeDrive</p>");
        return html.ToString();
    }
}