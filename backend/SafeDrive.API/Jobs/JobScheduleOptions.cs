using SafeDrive.Core.Common;

namespace SafeDrive.API.Jobs;

/// <summary>"Jobs" settings: when the recurring jobs run (cron), in which time zone.</summary>
public sealed class JobScheduleOptions
{
    public const string SectionName = "Jobs";

    /// <summary>IANA id, for example "Asia/Amman". Falls back to UTC when unknown.</summary>
    public string TimeZone { get; set; } = FleetTime.ZoneId;

    /// <summary>Nightly score recalculation + high-risk flags. Default 02:00.</summary>
    public string RecalculateScoresCron { get; set; } = "0 2 * * *";

    /// <summary>Weekly scorecard email. Default Sunday 08:00 (weeks start on Sunday, FR-25).</summary>
    public string WeeklyScorecardCron { get; set; } = "0 8 * * 0";

    /// <summary>Overdue coaching sessions → Missed. Default 02:30.</summary>
    public string MissedSessionsCron { get; set; } = "30 2 * * *";

    /// <summary>Background workers in this API process.</summary>
    public int WorkerCount { get; set; } = 2;
}
