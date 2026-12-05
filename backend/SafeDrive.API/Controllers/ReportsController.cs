using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Reports;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>Scorecard export to Excel (ClosedXML) or PDF (QuestPDF) (FR-28).</summary>
[ApiController]
[Route("api/reports")]
[Authorize]
public sealed class ReportsController : ControllerBase
{
    private readonly IScorecardService _scorecardService;

    public ReportsController(IScorecardService scorecardService)
    {
        _scorecardService = scorecardService;
    }

    /// <summary>
    /// For each driver in a date range: trips, distance, score, risk level, events by type and coaching sessions.
    /// Admins and Safety Managers export any driver or all active drivers; a driver exports their own scorecard.
    /// </summary>
    /// <remarks>Example: <c>GET /api/reports/scorecard?from=2026-11-01&amp;to=2026-11-30&amp;format=xlsx</c></remarks>
    /// <response code="200">The file (xlsx or pdf).</response>
    /// <response code="400">Unknown format, from after to, or a period longer than 366 days.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">A driver asked for another driver's scorecard.</response>
    /// <response code="404">No driver with this id.</response>
    [HttpGet("scorecard")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Scorecard([FromQuery] ScorecardReportQuery query, CancellationToken cancellationToken)
    {
        var file = await _scorecardService.ExportAsync(
            query, User.GetUserId(), User.IsInRole(RoleNames.Driver), cancellationToken);
        return File(file.Content, file.ContentType, file.FileName);
    }
}
