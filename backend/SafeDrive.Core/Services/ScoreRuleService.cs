using SafeDrive.Core.DTOs.ScoreRules;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class ScoreRuleService : IScoreRuleService
{
    private readonly IScoreRuleRepository _rules;

    public ScoreRuleService(IScoreRuleRepository rules)
    {
        _rules = rules;
    }

    public async Task<IReadOnlyList<ScoreRuleDto>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        var rules = await _rules.GetAllAsync(cancellationToken);
        return rules.Select(ScoreRuleDto.From).ToList();
    }

    public async Task<ScoreRuleDto> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var rule = await _rules.GetByIdAsync(id, cancellationToken)
                   ?? throw new NotFoundException($"Score rule {id} was not found.");

        return ScoreRuleDto.From(rule);
    }

    public async Task<ScoreRuleDto> UpdateAsync(int id, UpdateScoreRuleRequest request, CancellationToken cancellationToken = default)
    {
        var rule = await _rules.GetByIdAsync(id, cancellationToken)
                   ?? throw new NotFoundException($"Score rule {id} was not found.");

        var points = request.PenaltyPoints!.Value;   // [Required] on the DTO guarantees both values
        var isActive = request.IsActive!.Value;

        if (rule.PenaltyPoints == points && rule.IsActive == isActive)
        {
            return ScoreRuleDto.From(rule);          // nothing changed: keep UpdatedAt as it is
        }

        rule.PenaltyPoints = points;
        rule.IsActive = isActive;
        // PostgreSQL keeps microseconds: drop the extra precision so the response matches what is stored.
        var now = DateTime.UtcNow;
        rule.UpdatedAt = now.AddTicks(-(now.Ticks % 10));

        await _rules.SaveChangesAsync(cancellationToken);
        return ScoreRuleDto.From(rule);
    }

    public async Task<IReadOnlyDictionary<DrivingEventType, int>> GetPenaltyTableAsync(CancellationToken cancellationToken = default)
    {
        var rules = await _rules.GetAllAsync(cancellationToken);

        // Every event type gets an entry; a type without a rule or with an inactive rule costs 0 points.
        return Enum.GetValues<DrivingEventType>().ToDictionary(
            type => type,
            type => rules.FirstOrDefault(r => r.EventType == type) is { IsActive: true } rule ? rule.PenaltyPoints : 0);
    }
}
