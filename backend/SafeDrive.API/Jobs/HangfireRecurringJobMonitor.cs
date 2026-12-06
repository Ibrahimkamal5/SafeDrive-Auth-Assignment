using Hangfire;
using Hangfire.Storage;
using SafeDrive.Core.DTOs.Jobs;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Jobs;

namespace SafeDrive.API.Jobs;

/// <summary>Reads the recurring jobs from Hangfire's storage (#81): schedule, last run and its result, next run.</summary>
public sealed class HangfireRecurringJobMonitor : IRecurringJobMonitor
{
    /// <summary>Readable names and display order of the recurring jobs.</summary>
    private static readonly (string Id, string Name)[] KnownJobs =
    [
        (JobNames.RecalculateScores, "Recalculate driver scores"),
        (JobNames.MissedSessions, "Mark missed coaching sessions"),
        (JobNames.WeeklyScorecard, "Weekly scorecard email")
    ];

    private readonly JobStorage _storage;

    public HangfireRecurringJobMonitor(JobStorage storage)
    {
        _storage = storage;
    }

    public IReadOnlyList<RecurringJobStatusDto> GetRecurringJobs()
    {
        using var connection = _storage.GetConnection();
        var jobs = connection.GetRecurringJobs().ToDictionary(j => j.Id, StringComparer.Ordinal);

        var known = KnownJobs
            .Where(k => jobs.ContainsKey(k.Id))
            .Select(k => ToDto(jobs[k.Id], k.Name));
        var others = jobs.Values
            .Where(j => KnownJobs.All(k => k.Id != j.Id))
            .OrderBy(j => j.Id, StringComparer.Ordinal)
            .Select(j => ToDto(j, j.Id));

        return known.Concat(others).ToList();
    }

    private static RecurringJobStatusDto ToDto(RecurringJobDto job, string name) =>
        new(job.Id,
            name,
            job.Cron,
            job.TimeZoneId ?? "UTC",
            AsUtc(job.LastExecution),
            string.IsNullOrEmpty(job.LastJobState) ? null : job.LastJobState,
            AsUtc(job.NextExecution));

    private static DateTime? AsUtc(DateTime? value) =>
        value is null ? null : DateTime.SpecifyKind(value.Value, DateTimeKind.Utc);
}
