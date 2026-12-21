using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.ScoreRules;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Score rules (FR-08): one rule per event type, seeded with the database. Admins and safety managers can
/// read them; only the Admin changes them. There is no create or delete: the five event types are fixed.
/// </summary>
[ApiController]
[Route("api/score-rules")]
[Authorize(Roles = RoleNames.Staff)]
[Produces("application/json")]
public sealed class ScoreRulesController : ControllerBase
{
    private readonly IScoreRuleService _scoreRuleService;

    public ScoreRulesController(IScoreRuleService scoreRuleService)
    {
        _scoreRuleService = scoreRuleService;
    }

    /// <summary>All score rules, ordered by id.</summary>
    /// <response code="200">The five rules.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ScoreRuleDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<ScoreRuleDto>>> GetAll(CancellationToken cancellationToken)
    {
        var rules = await _scoreRuleService.GetAllAsync(cancellationToken);
        return Ok(rules);
    }

    /// <summary>One score rule.</summary>
    /// <response code="200">The rule.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    /// <response code="404">No rule with this id.</response>
    [HttpGet("{id:int}")]
    [ProducesResponseType<ScoreRuleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ScoreRuleDto>> GetById(int id, CancellationToken cancellationToken)
    {
        var rule = await _scoreRuleService.GetByIdAsync(id, cancellationToken);
        return Ok(rule);
    }

    /// <summary>
    /// Changes the penalty points (0 - 100) and the active flag of a rule (Admin only).
    /// Trip scores already calculated keep their value; new calculations use the new rule.
    /// </summary>
    /// <response code="200">The updated rule.</response>
    /// <response code="400">Missing value or penalty points outside 0 - 100.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    /// <response code="404">No rule with this id.</response>
    [HttpPut("{id:int}")]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType<ScoreRuleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ScoreRuleDto>> Update(int id, UpdateScoreRuleRequest request, CancellationToken cancellationToken)
    {
        var rule = await _scoreRuleService.UpdateAsync(User.GetUserId(), id, request, cancellationToken);
        return Ok(rule);
    }
}
