using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.API.Filters;
using SafeDrive.API.Jobs;
using SafeDrive.Core.DTOs.Auth;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

[ApiController]
[Route("api/auth")]
[Produces("application/json")]
public sealed class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly IConfiguration _configuration;

    public AuthController(IAuthService authService, IConfiguration configuration)
    {
        _authService = authService;
        _configuration = configuration;
    }

    /// <summary>Creates a SafeDrive Driver account (FR-01).</summary>
    [AllowAnonymous]
    [HttpPost("register")]
    [ProducesResponseType<UserSummaryDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserSummaryDto>> Register(RegisterRequest request, CancellationToken cancellationToken)
    {
        var user = await _authService.RegisterAsync(request, cancellationToken);
        return CreatedAtAction(nameof(Login), user);
    }

    /// <summary>Logs in with e-mail and password and returns a JWT (FR-02).</summary>
    /// <response code="200">Valid credentials: token, expiry and the signed-in user.</response>
    /// <response code="400">Missing or malformed e-mail / password.</response>
    /// <response code="401">Wrong e-mail or password.</response>
    /// <response code="403">The account is deactivated, or locked after three failed attempts.</response>
    /// <remarks>A successful login also removes the Hangfire dashboard cookie left by an earlier Admin session.</remarks>
    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType<LoginResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest request, CancellationToken cancellationToken)
    {
        var response = await _authService.LoginAsync(request, cancellationToken);
        HangfireDashboardAuthorization.ClearCookie(Response);
        return Ok(response);
    }

    /// <summary>Requests a single-use password-reset link. The response does not reveal whether the e-mail exists.</summary>
    [AllowAnonymous]
    [HttpPost("forgot-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ForgotPassword(
        RequestPasswordResetRequest request,
        CancellationToken cancellationToken)
    {
        var frontendBaseUrl = _configuration["PasswordReset:FrontendBaseUrl"]
            ?? throw new InvalidOperationException("PasswordReset:FrontendBaseUrl is not configured.");
        await _authService.RequestPasswordResetAsync(request.Email, frontendBaseUrl, cancellationToken);
        return Ok(new { message = "If an account exists for that email, a password reset link has been sent." });
    }

    /// <summary>Consumes a password-reset link and stores a hash of the new password.</summary>
    [AllowAnonymous]
    [HttpPost("reset-password")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        await _authService.ResetPasswordAsync(request, cancellationToken);
        return NoContent();
    }

    /// <summary>
    /// Ends the browser session on the server side: removes the HttpOnly Hangfire dashboard cookie, which the
    /// Angular app cannot delete itself. The JWT is stateless; the app drops it from localStorage.
    /// </summary>
    /// <response code="204">Done (also when there was no cookie or no token).</response>
    [AllowAnonymous]
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public IActionResult Logout()
    {
        HangfireDashboardAuthorization.ClearCookie(Response);
        return NoContent();
    }

    /// <summary>Returns the user that owns the token — a quick way to test the token in Swagger.</summary>
    /// <response code="200">The signed-in user.</response>
    /// <response code="401">Missing, expired or invalid token.</response>
    [HttpGet("me")]
    [AllowPendingPasswordChange]
    [ProducesResponseType<UserSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UserSummaryDto>> Me(CancellationToken cancellationToken)
    {
        var user = await _authService.GetCurrentUserAsync(User.GetUserId(), cancellationToken);
        return Ok(user);
    }

    /// <summary>
    /// Replaces the signed-in user's password. Required at first login for accounts created by the Admin
    /// with a temporary password (FR-01). Returns a new token: use it instead of the old one.
    /// </summary>
    /// <response code="200">Password changed: new token, expiry and the user (mustChangePassword = false).</response>
    /// <response code="400">Weak new password, wrong current password, or the same password again.</response>
    /// <response code="401">Missing, expired or invalid token.</response>
    [HttpPost("change-password")]
    [AllowPendingPasswordChange]
    [ProducesResponseType<LoginResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<LoginResponse>> ChangePassword(ChangePasswordRequest request, CancellationToken cancellationToken)
    {
        var response = await _authService.ChangePasswordAsync(User.GetUserId(), request, cancellationToken);
        return Ok(response);
    }
}
