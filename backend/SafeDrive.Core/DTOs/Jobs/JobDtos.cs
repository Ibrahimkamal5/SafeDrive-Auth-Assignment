using SafeDrive.Core.Enums;

namespace SafeDrive.Core.DTOs.Jobs;

/// <summary>Response of the Admin trigger endpoints (202 Accepted).</summary>
/// <param name="JobId">Hangfire job id.</param>
/// <param name="Job">Which job was queued.</param>
/// <param name="DashboardUrl">Where the Admin can follow the job.</param>
public sealed record JobQueuedDto(string JobId, string Job, string DashboardUrl);

/// <summary>Result of the nightly score job, shown in the Hangfire dashboard.</summary>
public sealed record ScoreJobResult(
    int DriversRecalculated,
    int DriversFlaggedHighRisk,
    int NotificationsCreated,
    int EmailsSent,
    int EmailsFailed,
    int BadgesAwarded = 0);

/// <summary>Result of an email job, shown in the Hangfire dashboard.</summary>
public sealed record EmailJobResult(int Recipients, int EmailsSent, int EmailsFailed);

public sealed record UserContact(int Id, string FullName, string Email);

public sealed record EventTypeCount(DrivingEventType Type, int Count);

/// <summary>One driver's week for the scorecard email.</summary>
public sealed record WeeklyDriverSummary(
    int DriverId,
    string FullName,
    string Email,
    decimal? CurrentScore,
    RiskLevel? RiskLevel,
    int TripsCompleted,
    decimal DistanceKm,
    IReadOnlyList<EventTypeCount> EventsByType);
