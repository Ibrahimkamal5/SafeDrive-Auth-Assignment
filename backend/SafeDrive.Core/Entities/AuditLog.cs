namespace SafeDrive.Core.Entities;

/// <summary>
/// One recorded change: who did what to which record, and when (brief §10.1, extra feature). Rows are only ever
/// added, never changed, so the log is a reliable history of sensitive actions.
/// </summary>
public class AuditLog
{
    public long Id { get; set; }

    /// <summary>The user who made the change; null when a background job made it.</summary>
    public int? UserId { get; set; }
    public User? User { get; set; }

    /// <summary>One of <see cref="Common.AuditActions"/>.</summary>
    public string Action { get; set; } = string.Empty;

    /// <summary>The kind of record that changed, one of <see cref="Common.AuditEntities"/>.</summary>
    public string EntityName { get; set; } = string.Empty;

    public int EntityId { get; set; }

    /// <summary>What changed, as JSON text (for example the old and the new value).</summary>
    public string? Details { get; set; }

    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}
