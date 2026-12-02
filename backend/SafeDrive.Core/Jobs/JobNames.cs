namespace SafeDrive.Core.Jobs;

/// <summary>Ids of the recurring jobs, as shown in the Hangfire dashboard (§6.2).</summary>
public static class JobNames
{
    public const string RecalculateScores = "recalculate-scores";
    public const string WeeklyScorecard = "weekly-scorecard";
    public const string MissedSessions = "mark-missed-sessions";
    public const string DriverScore = "driver-score";
}
