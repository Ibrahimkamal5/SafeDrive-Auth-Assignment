using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Badges;
using SafeDrive.Core.DTOs.Leaderboard;
using SafeDrive.Core.Interfaces.Services;
using SafeDrive.Core.Services;

namespace SafeDrive.API.Controllers;

/// <summary>Leaderboard and badges (brief §10.1, extra feature).</summary>
[ApiController]
[Authorize]
[Produces("application/json")]
public sealed class LeaderboardController : ControllerBase
{
    private readonly IBadgeService _badges;

    public LeaderboardController(IBadgeService badges)
    {
        _badges = badges;
    }

    /// <summary>Drivers ranked by their 30-day score, highest first; equal scores share a rank.</summary>
    /// <remarks>
    /// A driver gets the top 10 and their own entry in <c>me</c>, and sees only their own risk level.
    /// Staff get the top <c>top</c> drivers (1 - 100, default 100).
    /// </remarks>
    /// <response code="200">The leaderboard.</response>
    /// <response code="400">Top outside 1 - 100.</response>
    /// <response code="401">Missing or invalid token.</response>
    [HttpGet("api/leaderboard")]
    [ProducesResponseType<LeaderboardDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<LeaderboardDto>> Get(
        [FromQuery, Range(1, BadgeService.MaxTop)] int top = BadgeService.MaxTop,
        CancellationToken cancellationToken = default)
    {
        var isDriver = User.GetRole() == RoleNames.Driver;
        return Ok(await _badges.GetLeaderboardAsync(User.GetUserId(), isDriver, top, cancellationToken));
    }

    /// <summary>The badges drivers can earn and how.</summary>
    /// <response code="200">The three badges.</response>
    /// <response code="401">Missing or invalid token.</response>
    [HttpGet("api/badges")]
    [ProducesResponseType<IReadOnlyList<BadgeDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<BadgeDto>>> GetBadges(CancellationToken cancellationToken)
    {
        return Ok(await _badges.GetCatalogAsync(cancellationToken));
    }

    /// <summary>The signed-in driver's badges, newest first.</summary>
    /// <response code="200">The driver's badges (empty when none yet).</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not a driver.</response>
    [HttpGet("api/badges/me")]
    [Authorize(Roles = RoleNames.Driver)]
    [ProducesResponseType<IReadOnlyList<EarnedBadgeDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<EarnedBadgeDto>>> GetMine(CancellationToken cancellationToken)
    {
        return Ok(await _badges.GetEarnedAsync(User.GetUserId(), cancellationToken));
    }

    /// <summary>One driver's badges, newest first (staff, for the driver's scorecard).</summary>
    /// <response code="200">The driver's badges (empty when none yet).</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not staff.</response>
    /// <response code="404">No driver with this id.</response>
    [HttpGet("api/badges/drivers/{driverId:int}")]
    [Authorize(Roles = RoleNames.Staff)]
    [ProducesResponseType<IReadOnlyList<EarnedBadgeDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<EarnedBadgeDto>>> GetForDriver(int driverId, CancellationToken cancellationToken)
    {
        return Ok(await _badges.GetEarnedAsync(driverId, cancellationToken));
    }
}
