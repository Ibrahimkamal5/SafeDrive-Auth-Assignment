using SafeDrive.Core.DTOs.ScoreRules;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Tests.Fakes;

/// <summary>Score rules from memory; only the penalty table is used by the scoring service.</summary>
internal sealed class FakeScoreRuleService(IReadOnlyDictionary<DrivingEventType, int> penalties) : IScoreRuleService
{
    public Task<IReadOnlyDictionary<DrivingEventType, int>> GetPenaltyTableAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult(penalties);

    public Task<IReadOnlyList<ScoreRuleDto>> GetAllAsync(CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<ScoreRuleDto> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<ScoreRuleDto> UpdateAsync(int actorId, int id, UpdateScoreRuleRequest request, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();
}
