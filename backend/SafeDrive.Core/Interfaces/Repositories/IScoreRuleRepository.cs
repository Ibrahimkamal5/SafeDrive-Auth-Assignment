using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IScoreRuleRepository
{
    /// <summary>All rules, ordered by id (read-only).</summary>
    Task<IReadOnlyList<ScoreRule>> GetAllAsync(CancellationToken cancellationToken = default);

    /// <summary>One rule, tracked so it can be updated.</summary>
    Task<ScoreRule?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
