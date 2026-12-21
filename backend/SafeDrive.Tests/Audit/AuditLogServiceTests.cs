using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.AuditLogs;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Services;
using SafeDrive.Tests.Fakes;

namespace SafeDrive.Tests.Audit;

/// <summary>Brief §10.1 audit log: rows are written in a fixed shape and the Admin's filters are validated.</summary>
public class AuditLogServiceTests
{
    private readonly RecordingAuditLogRepository _repository = new();

    private AuditLogService Service() => new(_repository);

    [Fact]
    public void Record_stores_the_change_as_camel_case_json_without_unchanged_values()
    {
        Service().Record(1, AuditActions.ScoreRuleChanged, AuditEntities.ScoreRule, 3,
            new { rule = "Speeding", penaltyPoints = new { from = 10, to = 12 }, active = (object?)null });

        var row = Assert.Single(_repository.Added);
        Assert.Equal(1, row.UserId);
        Assert.Equal(AuditActions.ScoreRuleChanged, row.Action);
        Assert.Equal(AuditEntities.ScoreRule, row.EntityName);
        Assert.Equal(3, row.EntityId);
        Assert.Equal("""{"rule":"Speeding","penaltyPoints":{"from":10,"to":12}}""", row.Details);
        Assert.True(DateTime.UtcNow - row.Timestamp < TimeSpan.FromMinutes(1));
    }

    [Fact]
    public void Record_without_a_user_means_a_background_job_made_the_change()
    {
        Service().Record(null, AuditActions.CoachingMissed, AuditEntities.CoachingSession, 9);

        var row = Assert.Single(_repository.Added);
        Assert.Null(row.UserId);
        Assert.Null(row.Details);
    }

    [Fact]
    public void Record_refuses_an_unknown_action()
    {
        Assert.Throws<ArgumentException>(() => Service().Record(1, "Deleted", AuditEntities.User, 1));
        Assert.Empty(_repository.Added);
    }

    [Fact]
    public void Record_cuts_very_long_details()
    {
        Service().Record(1, AuditActions.DisputeDismissed, AuditEntities.DrivingEvent, 1, new { note = new string('x', 5000) });

        Assert.Equal(AuditLogService.MaxDetailsLength, Assert.Single(_repository.Added).Details!.Length);
    }

    [Fact]
    public async Task Search_reads_dates_without_a_time_zone_as_utc_and_matches_the_action_name()
    {
        await Service().SearchAsync(new AuditLogQuery
        {
            Action = "rolechanged",
            From = new DateTime(2026, 12, 1),
            To = new DateTime(2026, 12, 22)
        });

        var query = _repository.LastQuery!;
        Assert.Equal(AuditActions.RoleChanged, query.Action);
        Assert.Equal(DateTimeKind.Utc, query.From!.Value.Kind);
        Assert.Equal(new DateTime(2026, 12, 22, 0, 0, 0, DateTimeKind.Utc), query.To);
    }

    [Fact]
    public async Task Search_refuses_a_range_that_ends_before_it_starts()
    {
        await Assert.ThrowsAsync<BadRequestException>(() => Service().SearchAsync(new AuditLogQuery
        {
            From = new DateTime(2026, 12, 22),
            To = new DateTime(2026, 12, 1)
        }));
    }

    [Fact]
    public async Task Search_refuses_a_user_together_with_system_changes_only()
    {
        await Assert.ThrowsAsync<BadRequestException>(() =>
            Service().SearchAsync(new AuditLogQuery { UserId = 1, SystemOnly = true }));
    }
}
