using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.AuditLogs;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>Audit log — Admin only (brief §10.1, extra feature): who changed what, and when.</summary>
[ApiController]
[Route("api/audit-logs")]
[Authorize(Roles = RoleNames.Admin)]
[Produces("application/json")]
public sealed class AuditLogsController : ControllerBase
{
    private readonly IAuditLogService _auditLog;

    public AuditLogsController(IAuditLogService auditLog)
    {
        _auditLog = auditLog;
    }

    /// <summary>Lists recorded changes, newest first, with user, action and date filters and server-side paging.</summary>
    /// <remarks>Example: <c>GET /api/audit-logs?userId=1&amp;action=RoleChanged&amp;from=2026-12-01&amp;to=2026-12-22&amp;page=1&amp;pageSize=20</c></remarks>
    /// <response code="200">One page of the log with the total count.</response>
    /// <response code="400">Invalid paging, unknown action, or 'from' not before 'to'.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    [HttpGet]
    [ProducesResponseType<PagedResult<AuditLogDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<AuditLogDto>>> Search(
        [FromQuery] AuditLogQuery query,
        CancellationToken cancellationToken)
    {
        return Ok(await _auditLog.SearchAsync(query, cancellationToken));
    }

    /// <summary>The users who appear in the log, for the user filter.</summary>
    /// <response code="200">Users with at least one recorded change, by name.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    [HttpGet("actors")]
    [ProducesResponseType<IReadOnlyList<AuditActorDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<AuditActorDto>>> GetActors(CancellationToken cancellationToken)
    {
        return Ok(await _auditLog.GetActorsAsync(cancellationToken));
    }

    /// <summary>The action names the log can contain, for the action filter.</summary>
    /// <response code="200">Every audit action.</response>
    [HttpGet("actions")]
    [ProducesResponseType<IReadOnlyList<string>>(StatusCodes.Status200OK)]
    public ActionResult<IReadOnlyList<string>> GetActions() => Ok(AuditActions.All);
}
