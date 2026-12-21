using System.Text.Json;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.ScoreRules;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Jobs;
using SafeDrive.Core.Services;
using SafeDrive.Tests.Fakes;

namespace SafeDrive.Tests.Audit;

/// <summary>Brief §10.1: the sensitive changes write an audit row, with the user who made them.</summary>
public class AuditedChangesTests
{
    [Fact]
    public async Task A_score_rule_change_is_logged_with_only_the_values_that_changed()
    {
        var rules = new InMemoryScoreRuleRepository();
        rules.Rules.Add(new ScoreRule { Id = 1, EventType = DrivingEventType.Speeding, PenaltyPoints = 10, IsActive = true });
        var audit = new RecordingAuditLogService();

        await new ScoreRuleService(rules, audit)
            .UpdateAsync(actorId: 5, id: 1, new UpdateScoreRuleRequest { PenaltyPoints = 12, IsActive = true });

        var row = Assert.Single(audit.Records);
        Assert.Equal(5, row.UserId);
        Assert.Equal(AuditActions.ScoreRuleChanged, row.Action);
        Assert.Equal(1, row.EntityId);
        var json = JsonSerializer.Serialize(row.Details);
        Assert.Contains("\"from\":10", json);
        Assert.Contains("\"to\":12", json);
        Assert.Contains("\"active\":null", json);   // unchanged: left out when the row is written
        Assert.Equal(1, rules.Saves);
    }

    [Fact]
    public async Task Saving_a_score_rule_without_a_change_logs_nothing()
    {
        var rules = new InMemoryScoreRuleRepository();
        rules.Rules.Add(new ScoreRule { Id = 1, EventType = DrivingEventType.Speeding, PenaltyPoints = 10, IsActive = true });
        var audit = new RecordingAuditLogService();

        await new ScoreRuleService(rules, audit)
            .UpdateAsync(actorId: 5, id: 1, new UpdateScoreRuleRequest { PenaltyPoints = 10, IsActive = true });

        Assert.Empty(audit.Records);
        Assert.Equal(0, rules.Saves);
    }

    [Fact]
    public async Task Sessions_the_nightly_job_marks_missed_are_logged_without_a_user()
    {
        var repository = new FakeScheduledJobRepository();
        repository.OverdueSessions.Add(new CoachingSession
        {
            Id = 4,
            DriverId = 7,
            Topic = "Harsh braking",
            ScheduledAt = DateTime.UtcNow.AddDays(-3),
            Status = CoachingSessionStatus.Scheduled
        });
        var audit = new RecordingAuditLogService();
        var job = new ScheduledJobService(new FakeDriverScoreService(), repository, new NullEmailSender(),
            new RecordingNotificationService(), audit, new FakeBadgeService());

        var count = await job.MarkOverdueSessionsMissedAsync();

        Assert.Equal(1, count);
        var row = Assert.Single(audit.Records);
        Assert.Null(row.UserId);
        Assert.Equal(AuditActions.CoachingMissed, row.Action);
        Assert.Equal(AuditEntities.CoachingSession, row.EntityName);
        Assert.Equal(4, row.EntityId);
        Assert.Equal(CoachingSessionStatus.Missed, repository.OverdueSessions[0].Status);
    }
}
