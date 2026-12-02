using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Users;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>User management — Admin only (FR-01, FR-05, FR-06).</summary>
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

    /// <summary>Lists accounts with search, filters, sorting and server-side paging (FR-06).</summary>
    /// <remarks>Example: <c>GET /api/users?search=ali&amp;role=Driver&amp;isActive=true&amp;isLocked=false&amp;sortBy=name&amp;page=1&amp;pageSize=10</c></remarks>
    /// <response code="200">One page of accounts with the total count.</response>
    /// <response code="400">Invalid paging, filter or sort value.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    [HttpGet]
    [ProducesResponseType<PagedResult<UserDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<UserDto>>> Search([FromQuery] UserQuery query, CancellationToken cancellationToken)
    {
        var page = await _userService.SearchAsync(query, cancellationToken);
        return Ok(page);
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

    /// <summary>Edits an account's details (FR-05): name, phone and, for drivers, licence number and join date.</summary>
    /// <remarks>Full update: send the name and phone every time. For a driver an empty <c>licenceNumber</c> clears it and an
    /// empty <c>joinedAt</c> keeps the current date. E-mail and role are not changed here.</remarks>
    /// <response code="200">The updated account.</response>
    /// <response code="400">Invalid input, driver-only fields on another role, or a join date in the future.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    /// <response code="404">No account with this id.</response>
    /// <response code="409">Another driver already has this licence number.</response>
    [HttpPut("{id:int}")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserDto>> Update(int id, UpdateUserRequest request, CancellationToken cancellationToken)
    {
        var user = await _userService.UpdateAsync(id, request, cancellationToken);
        return Ok(user);
    }

    /// <summary>Changes the role of another account (FR-06). The user must log in again to get the new role.</summary>
    /// <response code="200">The updated account.</response>
    /// <response code="400">Unknown role, or the Admin tried to change their own role.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    /// <response code="404">No account with this id.</response>
    /// <response code="409">The change would leave the system without an active Admin.</response>
    [HttpPut("{id:int}/role")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserDto>> ChangeRole(int id, ChangeRoleRequest request, CancellationToken cancellationToken)
    {
        var user = await _userService.ChangeRoleAsync(User.GetUserId(), id, request, cancellationToken);
        return Ok(user);
    }

    /// <summary>Deactivates (<c>isActive: false</c>) or reactivates an account (FR-06). A deactivated user cannot log in.</summary>
    /// <response code="200">The updated account.</response>
    /// <response code="400">Missing value, or the Admin tried to deactivate their own account.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    /// <response code="404">No account with this id.</response>
    /// <response code="409">The change would leave the system without an active Admin.</response>
    [HttpPut("{id:int}/status")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserDto>> ChangeStatus(int id, ChangeStatusRequest request, CancellationToken cancellationToken)
    {
        var user = await _userService.ChangeStatusAsync(User.GetUserId(), id, request, cancellationToken);
        return Ok(user);
    }

    /// <summary>Unlocks an account that was locked after three failed login attempts (FR-02).</summary>
    /// <remarks>Clears the failed-attempt count. Calling it for an account that is not locked changes nothing.</remarks>
    /// <response code="200">The updated account.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    /// <response code="404">No account with this id.</response>
    [HttpPost("{id:int}/unlock")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserDto>> Unlock(int id, CancellationToken cancellationToken)
    {
        var user = await _userService.UnlockAsync(id, cancellationToken);
        return Ok(user);
    }
}
