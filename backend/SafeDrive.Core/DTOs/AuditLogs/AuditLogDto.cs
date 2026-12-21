using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.AuditLogs;

/// <summary>One audit log row as the Admin sees it. <see cref="UserName"/> is null for changes made by a background job.</summary>
public sealed record AuditLogDto(
    long Id,
    int? UserId,
    string? UserName,
    string? UserRole,
    string Action,
    string EntityName,
    int EntityId,
    string? Details,
    DateTime Timestamp)
{
    public static AuditLogDto From(AuditLog log) => new(
        log.Id,
        log.UserId,
        log.User?.FullName,
        log.User?.Role?.Name,
        log.Action,
        log.EntityName,
        log.EntityId,
        log.Details,
        log.Timestamp);
}

/// <summary>A user who appears in the audit log, for the Admin's "user" filter.</summary>
public sealed record AuditActorDto(int Id, string FullName, string Role);
