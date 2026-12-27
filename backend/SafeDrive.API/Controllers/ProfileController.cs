using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.API.Services;
using SafeDrive.Core.DTOs.Users;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// The signed-in user's own profile (FR-05). Every role can use it; nobody can reach another user's profile here.
/// E-mail, role, licence number and join date are read-only here and managed by the Admin (<c>PUT /api/users/{id}</c>).
/// </summary>
[ApiController]
[Route("api/profile")]
[Authorize]
[Produces("application/json")]
public sealed class ProfileController : ControllerBase
{
    private readonly IUserService _userService;
    private readonly IPhotoStorage _photos;

    public ProfileController(IUserService userService, IPhotoStorage photos)
    {
        _userService = userService;
        _photos = photos;
    }

    /// <summary>The signed-in user's profile, including the driver fields for drivers.</summary>
    /// <response code="200">The profile.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The temporary password must be changed first.</response>
    [HttpGet]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<UserDto>> Get(CancellationToken cancellationToken) =>
        Ok(await _userService.GetByIdAsync(User.GetUserId(), cancellationToken));

    /// <summary>Changes the signed-in user's full name and phone number.</summary>
    /// <remarks>The name inside the current token stays the same until the next login; read the profile for the new value.</remarks>
    /// <response code="200">The updated profile.</response>
    /// <response code="400">Missing or invalid name or phone number.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The temporary password must be changed first.</response>
    [HttpPut]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<UserDto>> Update(UpdateProfileRequest request, CancellationToken cancellationToken) =>
        Ok(await _userService.UpdateProfileAsync(User.GetUserId(), request, cancellationToken));

    /// <summary>Uploads or replaces the profile photo (jpg, jpeg, png or webp, max 2 MB). The old photo file is removed.</summary>
    /// <response code="200">The profile with its new <c>photoUrl</c>.</response>
    /// <response code="400">No file, file too large, or not a jpg / png / webp image.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The temporary password must be changed first.</response>
    [HttpPost("photo")]
    [Consumes("multipart/form-data")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<UserDto>> UploadPhoto(IFormFile file, CancellationToken cancellationToken)
    {
        var invalid = await _photos.ValidateAsync(file, cancellationToken);
        if (invalid is not null)
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Bad request", detail: invalid);

        var newUrl = await _photos.SaveAsync(file, IPhotoStorage.Users, cancellationToken);
        try
        {
            var (user, previousUrl) = await _userService.SetPhotoAsync(User.GetUserId(), newUrl, cancellationToken);
            _photos.Delete(previousUrl);
            return Ok(user);
        }
        catch
        {
            _photos.Delete(newUrl);   // the database was not updated: do not leave the file behind
            throw;
        }
    }

    /// <summary>Removes the profile photo.</summary>
    /// <response code="200">The profile with <c>photoUrl</c> null.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The temporary password must be changed first.</response>
    [HttpDelete("photo")]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<UserDto>> DeletePhoto(CancellationToken cancellationToken)
    {
        var (user, previousUrl) = await _userService.SetPhotoAsync(User.GetUserId(), null, cancellationToken);
        _photos.Delete(previousUrl);
        return Ok(user);
    }
}
