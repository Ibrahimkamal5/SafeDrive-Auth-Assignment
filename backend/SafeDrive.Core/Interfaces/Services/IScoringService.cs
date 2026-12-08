using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>
/// Trip score (FR-15). One place for the formula, used when a trip ends (FR-12) and when an event is
/// dismissed (FR-21), so both give the same number.
/// </summary>
public interface IScoringService
{
    /// <summary>
    /// max(0, 100 - sum of penalty points), where each event that is not Dismissed costs the penalty points of
    /// its type (current score rules, FR-08) times its severity (Low ×1, Medium ×2, High ×3).
    /// A trip with no events scores 100.
    /// </summary>
    Task<decimal> CalculateTripScoreAsync(IEnumerable<DrivingEvent> events, CancellationToken cancellationToken = default);
}
