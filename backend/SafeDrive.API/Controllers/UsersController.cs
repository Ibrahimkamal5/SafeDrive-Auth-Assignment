using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Users;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>User management — Admin only (FR-01, FR-06).</summary>
[ApiController]
[Route("api/users")]
[Authorize(Roles = RoleNames.Admin)]
[Produces("application/json")]
public sealed class UsersController : ControllerBase
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    /// <summary>Creates an account with a temporary password; the user must change it at first login (FR-01).</summary>
    /// <response code="201">Account created. The Location header points to the new user.</response>
    /// <response code="400">Invalid input (e-mail, phone, role, weak password, driver-only fields on another role).</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin, or must change their own password first.</response>
    /// <response code="409">The e-mail or the licence number is already used.</response>
    [HttpPost]
    [ProducesResponseType<UserDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserDto>> Create(CreateUserRequest request, CancellationToken cancellationToken)
    {
        var user = await _userService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = user.Id }, user);
    }

    /// <summary>Returns one account by id.</summary>
    /// <response code="200">The account.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    /// <response code="404">No account with this id.</response>
    [HttpGet("{id:int}")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserDto>> GetById(int id, CancellationToken cancellationToken)
    {
        var user = await _userService.GetByIdAsync(id, cancellationToken);
        return Ok(user);
    }
}
