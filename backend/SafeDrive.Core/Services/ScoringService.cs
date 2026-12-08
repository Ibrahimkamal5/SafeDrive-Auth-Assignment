using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

/// <summary>Trip score (FR-15): see <see cref="IScoringService.CalculateTripScoreAsync"/>.</summary>
public sealed class ScoringService : IScoringService
{
    /// <summary>A trip starts from a perfect score; penalties are taken off it.</summary>
    public const int PerfectScore = 100;

    private readonly IScoreRuleService _scoreRules;

    public ScoringService(IScoreRuleService scoreRules)
    {
        _scoreRules = scoreRules;
    }

    public async Task<decimal> CalculateTripScoreAsync(IEnumerable<DrivingEvent> events, CancellationToken cancellationToken = default)
    {
        // Read at calculation time, so a rule change only affects scores calculated from now on (FR-08).
        // An inactive rule is in the table with 0 points.
        var penalties = await _scoreRules.GetPenaltyTableAsync(cancellationToken);

        var totalPenalty = events
            .Where(e => e.ReviewStatus != ReviewStatus.Dismissed)   // a dismissed event no longer counts (FR-21)
            .Sum(e => penalties.GetValueOrDefault(e.Type) * (int)e.Severity);

        // Many events could take the score below zero; the lowest score is 0.
        return Math.Max(0, PerfectScore - totalPenalty);
    }
}
