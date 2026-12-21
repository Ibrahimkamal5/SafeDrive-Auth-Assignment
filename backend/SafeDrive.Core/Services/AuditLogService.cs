using System.Text.Json;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.AuditLogs;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

/// <summary>Audit log (brief §10.1): who did what and when.</summary>
public sealed class AuditLogService : IAuditLogService
{
    /// <summary>The longest Details text kept; the column is TEXT, but a log row must stay readable.</summary>
    public const int MaxDetailsLength = 2000;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        // Unchanged values are left out, so a row shows only what changed.
        DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull
    };

    private readonly IAuditLogRepository _repository;

    public AuditLogService(IAuditLogRepository repository)
    {
        _repository = repository;
    }

    public void Record(int? userId, string action, string entityName, int entityId, object? details = null)
    {
        if (!AuditActions.All.Contains(action))
        {
            throw new ArgumentException($"'{action}' is not an audit action.", nameof(action));
        }

        if (string.IsNullOrWhiteSpace(entityName) || entityName.Length > 50)
        {
            throw new ArgumentException("The entity name is required and must not exceed 50 characters.", nameof(entityName));
        }

        var json = details is null ? null : JsonSerializer.Serialize(details, JsonOptions);
        if (json is { Length: > MaxDetailsLength })
        {
            json = json[..MaxDetailsLength];
        }

        _repository.Add(new AuditLog
        {
            UserId = userId,
            Action = action,
            EntityName = entityName,
            EntityId = entityId,
            Details = json,
            Timestamp = DateTime.UtcNow
        });
    }

    public async Task<PagedResult<AuditLogDto>> SearchAsync(AuditLogQuery query, CancellationToken cancellationToken = default)
    {
        if (query.From is not null && query.To is not null && ToUtc(query.From) >= ToUtc(query.To))
        {
            throw new BadRequestException("'From' must be before 'To'.");
        }

        if (query.SystemOnly == true && query.UserId is not null)
        {
            throw new BadRequestException("Choose either a user or system changes, not both.");
        }

        // The query string has no time zone: read the dates as UTC (PostgreSQL timestamptz needs UTC values).
        query.From = ToUtc(query.From);
        query.To = ToUtc(query.To);
        query.Action = query.Action is null
            ? null
            : AuditActions.All.FirstOrDefault(a => a.Equals(query.Action, StringComparison.OrdinalIgnoreCase));

        var page = await _repository.SearchAsync(query, cancellationToken);
        return page.Map(AuditLogDto.From);
    }

    public Task<IReadOnlyList<AuditActorDto>> GetActorsAsync(CancellationToken cancellationToken = default) =>
        _repository.GetActorsAsync(cancellationToken);

    private static DateTime? ToUtc(DateTime? value) => value?.Kind switch
    {
        null => null,
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.Value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value!.Value, DateTimeKind.Utc)
    };
}
