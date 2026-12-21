using SafeDrive.Core.DTOs.ScoreRules;
using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>Score rules management (FR-08) and the penalty table used by score calculation (FR-15).</summary>
public interface IScoreRuleService
{
    Task<IReadOnlyList<ScoreRuleDto>> GetAllAsync(CancellationToken cancellationToken = default);

    Task<ScoreRuleDto> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>Changes the penalty points and the active flag of one rule (Admin). The change is recorded in the audit log.</summary>
    /// <param name="actorId">The signed-in Admin.</param>
    Task<ScoreRuleDto> UpdateAsync(int actorId, int id, UpdateScoreRuleRequest request, CancellationToken cancellationToken = default);

    /// <summary>
    /// Penalty points per event type as they are right now: inactive rules count 0. Score calculation reads
    /// this at calculation time, so a rule change affects only scores calculated from then on (FR-08).
    /// The severity multiplier (Low ×1, Medium ×2, High ×3) is applied by the scoring service.
    /// </summary>
    Task<IReadOnlyDictionary<DrivingEventType, int>> GetPenaltyTableAsync(CancellationToken cancellationToken = default);
}
