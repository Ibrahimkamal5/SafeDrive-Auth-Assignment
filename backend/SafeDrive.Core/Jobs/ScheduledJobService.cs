using System.Globalization;
using System.Net;
using System.Text;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.DTOs.Jobs;
using SafeDrive.Core.Entities;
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

    public ScheduledJobService(IDriverScoreService driverScores, IScheduledJobRepository repository, IEmailSender email)
    {
        _driverScores = driverScores;
        _repository = repository;
        _email = email;
    }

    public async Task<ScoreJobResult> RecalculateScoresAndFlagHighRiskAsync(CancellationToken cancellationToken = default)
    {
        var results = await _driverScores.RecalculateAllDriversAsync(cancellationToken);
        var turnedHigh = results.Where(r => r.BecameHighRisk).ToList();
        if (turnedHigh.Count == 0)
        {
            return new ScoreJobResult(results.Count, 0, 0, 0, 0);
        }

        // Only active drivers are reported; a deactivated account no longer drives.
        var names = await _repository.GetActiveDriverNamesAsync(turnedHigh.Select(r => r.DriverId), cancellationToken);
        var flagged = turnedHigh.Where(r => names.ContainsKey(r.DriverId)).ToList();
        if (flagged.Count == 0)
        {
            return new ScoreJobResult(results.Count, 0, 0, 0, 0);
        }

        var managers = await _repository.GetActiveUsersInRoleAsync(RoleNames.SafetyManager, cancellationToken);
        var notifications = new List<Notification>();
        foreach (var manager in managers)
        {
            foreach (var driver in flagged)
            {
                notifications.Add(new Notification
                {
                    UserId = manager.Id,
                    Title = "Driver at high risk",
                    Message = $"{names[driver.DriverId]}'s 30-day score dropped to {FormatScore(driver.Score)}. " +
                              "Consider scheduling a coaching session.",
                    Link = $"/drivers/{driver.DriverId}"
                });
            }
        }

        await _repository.AddNotificationsAsync(notifications, cancellationToken);
        await _repository.SaveChangesAsync(cancellationToken);

        var body = BuildHighRiskEmail(flagged, names);
        var (sent, failed) = await SendToAllAsync(managers.Select(m => m.Email),
            $"SafeDrive: {flagged.Count} driver(s) now at high risk", body, cancellationToken);

        return new ScoreJobResult(results.Count, flagged.Count, notifications.Count, sent, failed);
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

    public async Task<int> MarkOverdueSessionsMissedAsync(CancellationToken cancellationToken = default)
    {
        var sessions = await _repository.GetOverdueScheduledSessionsAsync(DateTime.UtcNow - MissedSessionGrace, cancellationToken);
        if (sessions.Count == 0)
        {
            return 0;
        }

        foreach (var session in sessions)
        {
            session.Status = CoachingSessionStatus.Missed;
        }

        await _repository.AddNotificationsAsync(sessions.Select(s => new Notification
        {
            UserId = s.DriverId,
            Title = "Coaching session missed",
            Message = $"The coaching session \"{s.Topic}\" on {s.ScheduledAt:yyyy-MM-dd HH:mm} UTC was marked as missed.",
            Link = $"/coaching-sessions/{s.Id}"
        }), cancellationToken);

        await _repository.SaveChangesAsync(cancellationToken);
        return sessions.Count;
    }

    public async Task<DriverScoreDto?> RecalculateDriverAsync(int driverId, CancellationToken cancellationToken = default)
    {
        try
        {
            return await _driverScores.RecalculateDriverAsync(driverId, cancellationToken);
        }
        catch (NotFoundException)
        {
            return null;   // the account was removed after the job was queued: nothing to do
        }
    }

    // ---------------------------------------------------------------- helpers

    private async Task<(int Sent, int Failed)> SendToAllAsync(
        IEnumerable<string> recipients, string subject, string body, CancellationToken cancellationToken)
    {
        var sent = 0;
        var failed = 0;
        foreach (var to in recipients)
        {
            try
            {
                await _email.SendAsync(to, subject, body, cancellationToken);
                sent++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                failed++;
            }
        }

        return (sent, failed);
    }

    private static string FormatScore(decimal? score) =>
        score?.ToString(ScoreFormat, CultureInfo.InvariantCulture) ?? "No data";

    private static string H(string text) => WebUtility.HtmlEncode(text);

    private static string BuildHighRiskEmail(IEnumerable<DriverScoreDto> drivers, IReadOnlyDictionary<int, string> names)
    {
        var html = new StringBuilder();
        html.AppendLine("<h2>Drivers now at high risk</h2>");
        html.AppendLine("<p>These drivers' 30-day score dropped below 60 in the latest recalculation:</p>");
        html.AppendLine("<table border=\"1\" cellpadding=\"6\" cellspacing=\"0\"><tr><th>Driver</th><th>Score</th></tr>");
        foreach (var d in drivers)
        {
            html.AppendLine($"<tr><td>{H(names[d.DriverId])}</td><td>{FormatScore(d.Score)}</td></tr>");
        }

        html.AppendLine("</table><p>Open SafeDrive to review their events or schedule a coaching session.</p>");
        return html.ToString();
    }

    private static string BuildScorecardEmail(WeeklyDriverSummary d, DateTime fromUtc, DateTime toUtc)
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
                html.AppendLine($"<li>{e.Type}: {e.Count}</li>");
            }

            html.AppendLine("</ul>");
        }

        html.AppendLine("<p>Drive safely,<br/>SafeDrive</p>");
        return html.ToString();
    }
}
