using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.AuditLogs;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>Records sensitive changes and lets the Admin read them back (brief §10.1, extra feature).</summary>
public interface IAuditLogService
{
    /// <summary>
    /// Records a change. The row is saved by the caller's next SaveChanges, in the same transaction as the change.
    /// </summary>
    /// <param name="userId">The signed-in user, or null for a background job.</param>
    /// <param name="action">One of <see cref="AuditActions"/>.</param>
    /// <param name="entityName">One of <see cref="AuditEntities"/>.</param>
    /// <param name="entityId">Id of the record that changed.</param>
    /// <param name="details">What changed; stored as JSON text. Null for none.</param>
    void Record(int? userId, string action, string entityName, int entityId, object? details = null);

    /// <summary>One page of the log with the user, action and date filters (Admin).</summary>
    Task<PagedResult<AuditLogDto>> SearchAsync(AuditLogQuery query, CancellationToken cancellationToken = default);

    /// <summary>The users who appear in the log, for the user filter.</summary>
    Task<IReadOnlyList<AuditActorDto>> GetActorsAsync(CancellationToken cancellationToken = default);
}
