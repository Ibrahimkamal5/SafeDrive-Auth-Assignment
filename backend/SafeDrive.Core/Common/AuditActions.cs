namespace SafeDrive.Core.Common;

/// <summary>The actions recorded in the audit log (brief §10.1). Use these constants, never string literals.</summary>
public static class AuditActions
{
    public const string RoleChanged = "RoleChanged";
    public const string UserDeactivated = "UserDeactivated";
    public const string UserReactivated = "UserReactivated";
    public const string ScoreRuleChanged = "ScoreRuleChanged";
    public const string DisputeAccepted = "DisputeAccepted";
    public const string DisputeDismissed = "DisputeDismissed";
    public const string CoachingScheduled = "CoachingScheduled";
    public const string CoachingRescheduled = "CoachingRescheduled";
    public const string CoachingCompleted = "CoachingCompleted";
    public const string CoachingMissed = "CoachingMissed";

    /// <summary>Every action, in the order the Admin's filter lists them.</summary>
    public static readonly IReadOnlyList<string> All =
    [
        RoleChanged, UserDeactivated, UserReactivated, ScoreRuleChanged, DisputeAccepted, DisputeDismissed,
        CoachingScheduled, CoachingRescheduled, CoachingCompleted, CoachingMissed
    ];
}

/// <summary>The kinds of records the audit log refers to.</summary>
public static class AuditEntities
{
    public const string User = "User";
    public const string ScoreRule = "ScoreRule";
    public const string DrivingEvent = "DrivingEvent";
    public const string CoachingSession = "CoachingSession";
}
