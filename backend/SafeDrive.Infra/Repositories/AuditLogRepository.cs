using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.AuditLogs;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class AuditLogRepository : IAuditLogRepository
{
    private readonly AppDbContext _db;

    public AuditLogRepository(AppDbContext db)
    {
        _db = db;
    }

    public void Add(AuditLog log) => _db.AuditLogs.Add(log);

    public async Task<PagedResult<AuditLog>> SearchAsync(AuditLogQuery query, CancellationToken cancellationToken = default)
    {
        var logs = _db.AuditLogs.AsNoTracking();

        if (query.UserId is not null)
        {
            logs = logs.Where(a => a.UserId == query.UserId);
        }

        if (query.SystemOnly == true)
        {
            logs = logs.Where(a => a.UserId == null);
        }

        if (query.Action is not null)
        {
            logs = logs.Where(a => a.Action == query.Action);
        }

        if (query.From is not null)
        {
            logs = logs.Where(a => a.Timestamp >= query.From);
        }

        if (query.To is not null)
        {
            logs = logs.Where(a => a.Timestamp < query.To);
        }

        var totalCount = await logs.CountAsync(cancellationToken);

        var items = await logs
            .Include(a => a.User).ThenInclude(u => u!.Role)
            .OrderByDescending(a => a.Timestamp)
            .ThenByDescending(a => a.Id)
            .Skip(query.RowsToSkip())
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<AuditLog>(items, query.Page, query.PageSize, totalCount);
    }

    public async Task<IReadOnlyList<AuditActorDto>> GetActorsAsync(CancellationToken cancellationToken = default) =>
        await _db.Users
            .AsNoTracking()
            .Where(u => _db.AuditLogs.Any(a => a.UserId == u.Id))
            .OrderBy(u => u.FullName)
            .Select(u => new AuditActorDto(u.Id, u.FullName, u.Role.Name))
            .ToListAsync(cancellationToken);
}
