namespace SafeDrive.Core.DTOs.Jobs;

/// <summary>State of one recurring background job (#81), for the "Nightly score job" card and the jobs page.</summary>
/// <param name="Id">Job id, as in <see cref="Jobs.JobNames"/>.</param>
/// <param name="Name">Readable name.</param>
/// <param name="Cron">Schedule as a cron expression.</param>
/// <param name="TimeZone">Time zone of the schedule.</param>
/// <param name="LastRunAt">When it last started (UTC); null if it has never run.</param>
/// <param name="LastResult">State of the last run: Succeeded, Failed, Processing, Enqueued...; null if it has never run.</param>
/// <param name="NextRunAt">Next scheduled start (UTC).</param>
public sealed record RecurringJobStatusDto(
    string Id,
    string Name,
    string Cron,
    string TimeZone,
    DateTime? LastRunAt,
    string? LastResult,
    DateTime? NextRunAt);
