using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.AuditLogs;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Tests.Fakes;

/// <summary>Keeps added rows in memory and remembers the last search.</summary>
internal sealed class RecordingAuditLogRepository : IAuditLogRepository
{
    public List<AuditLog> Added { get; } = [];
    public AuditLogQuery? LastQuery { get; private set; }

    public void Add(AuditLog log) => Added.Add(log);

    public Task<PagedResult<AuditLog>> SearchAsync(AuditLogQuery query, CancellationToken cancellationToken = default)
    {
        LastQuery = query;
        return Task.FromResult(new PagedResult<AuditLog>(Added, query.Page, query.PageSize, Added.Count));
    }

    public Task<IReadOnlyList<AuditActorDto>> GetActorsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<AuditActorDto>>([]);
}

/// <summary>Records what a service asked to log, without serialising it.</summary>
internal sealed class RecordingAuditLogService : IAuditLogService
{
    public List<(int? UserId, string Action, string EntityName, int EntityId, object? Details)> Records { get; } = [];

    public void Record(int? userId, string action, string entityName, int entityId, object? details = null) =>
        Records.Add((userId, action, entityName, entityId, details));

    public Task<PagedResult<AuditLogDto>> SearchAsync(AuditLogQuery query, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<IReadOnlyList<AuditActorDto>> GetActorsAsync(CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();
}

/// <summary>Score rules from memory; counts the saves.</summary>
internal sealed class InMemoryScoreRuleRepository : IScoreRuleRepository
{
    public List<ScoreRule> Rules { get; } = [];
    public int Saves { get; private set; }

    public Task<IReadOnlyList<ScoreRule>> GetAllAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<ScoreRule>>(Rules);

    public Task<ScoreRule?> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
        Task.FromResult(Rules.FirstOrDefault(r => r.Id == id));

    public Task SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        Saves++;
        return Task.CompletedTask;
    }
}
