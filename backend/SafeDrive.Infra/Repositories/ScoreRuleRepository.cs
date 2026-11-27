using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class ScoreRuleRepository : IScoreRuleRepository
{
    private readonly AppDbContext _db;

    public ScoreRuleRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<ScoreRule>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await _db.ScoreRules
            .AsNoTracking()
            .OrderBy(r => r.Id)
            .ToListAsync(cancellationToken);

    public Task<ScoreRule?> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
        _db.ScoreRules.FirstOrDefaultAsync(r => r.Id == id, cancellationToken);

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
