using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.ScoreRules;

/// <summary>One score rule: the penalty points for an event type and whether it counts (FR-08).</summary>
public sealed record ScoreRuleDto(int Id, string EventType, int PenaltyPoints, bool IsActive, DateTime UpdatedAt)
{
    public static ScoreRuleDto From(ScoreRule rule) =>
        new(rule.Id, rule.EventType.ToString(), rule.PenaltyPoints, rule.IsActive, rule.UpdatedAt);
}
