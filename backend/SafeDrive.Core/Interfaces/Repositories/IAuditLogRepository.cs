using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.AuditLogs;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

/// <summary>Data access for the audit log (brief §10.1).</summary>
public interface IAuditLogRepository
{
    /// <summary>
    /// Adds a row to the current unit of work without saving it. The caller's SaveChanges writes it together with
    /// the change it describes, so a change is never logged without being saved (or saved without being logged).
    /// </summary>
    void Add(AuditLog log);

    /// <summary>One page of rows, newest first, with the user who made each change.</summary>
    Task<PagedResult<AuditLog>> SearchAsync(AuditLogQuery query, CancellationToken cancellationToken = default);

    /// <summary>Every user who has at least one row, by name.</summary>
    Task<IReadOnlyList<AuditActorDto>> GetActorsAsync(CancellationToken cancellationToken = default);
}
