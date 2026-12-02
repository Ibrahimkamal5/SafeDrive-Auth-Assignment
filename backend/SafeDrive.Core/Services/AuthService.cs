using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Auth;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class AuthService : IAuthService
{
    // Same message for "no such e-mail" and "wrong password", so the API does not reveal which e-mails exist.
    private const string InvalidCredentials = "Invalid email or password.";

    private readonly IUserRepository _users;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ITokenService _tokenService;

    public AuthService(IUserRepository users, IPasswordHasher passwordHasher, ITokenService tokenService)
    {
        _users = users;
        _passwordHasher = passwordHasher;
        _tokenService = tokenService;
    }

    public async Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var now = DateTime.UtcNow;

        var user = await _users.GetByEmailAsync(email, cancellationToken)
                   ?? throw new UnauthorizedException(InvalidCredentials);

        // A locked account is refused before the password is checked, so it cannot be guessed while locked.
        if (LoginLockout.IsLocked(user, now))
        {
            throw new ForbiddenException(LockedMessage(user, now));
        }

        // Remembered now: an expired Admin lock is cleared below and must still be saved after a successful login.
        var hasLockoutState = user.FailedLoginCount != 0 || user.LockedAt is not null;

        if (LoginLockout.HasExpired(user, now))
        {
            LoginLockout.Reset(user);   // an Admin lock ends by itself after the waiting period
        }

        if (!_passwordHasher.Verify(user.PasswordHash, request.Password))
        {
            throw await RegisterFailedAttemptAsync(user, now, cancellationToken);
        }

        // Checked only after the password is verified, so the account state is not exposed to strangers.
        if (!user.IsActive)
        {
            throw new ForbiddenException("This account is deactivated. Please contact the administrator.");
        }

        if (hasLockoutState)
        {
            LoginLockout.Reset(user);   // a successful login starts the count again
            await _users.SaveChangesAsync(cancellationToken);
        }

        var token = _tokenService.CreateAccessToken(user);
        return new LoginResponse(token.Token, token.ExpiresAt, UserSummaryDto.From(user));
    }

    public async Task<UserSummaryDto> GetCurrentUserAsync(int userId, CancellationToken cancellationToken = default)
    {
        var user = await _users.GetByIdAsync(userId, cancellationToken)
                   ?? throw new NotFoundException("User not found.");

        return UserSummaryDto.From(user);
    }

    public async Task<LoginResponse> ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _users.GetByIdAsync(userId, cancellationToken)
                   ?? throw new NotFoundException("User not found.");

        // 400, not 401: the token is valid, only the form input is wrong — the client must not log the user out.
        if (!_passwordHasher.Verify(user.PasswordHash, request.CurrentPassword))
        {
            throw new BadRequestException("The current password is incorrect.");
        }

        if (request.NewPassword == request.CurrentPassword)
        {
            throw new BadRequestException("The new password must be different from the current password.");
        }

        user.PasswordHash = _passwordHasher.Hash(request.NewPassword);
        user.MustChangePassword = false;
        await _users.SaveChangesAsync(cancellationToken);

        // The old token still says must_change_password = true, so hand back a fresh one.
        var token = _tokenService.CreateAccessToken(user);
        return new LoginResponse(token.Token, token.ExpiresAt, UserSummaryDto.From(user));
    }

    /// <summary>Counts a wrong password and locks the account on the last allowed attempt (FR-02).
    /// Returns the error to send back: 401 for a wrong password, 403 once the account is locked.</summary>
    private async Task<Exception> RegisterFailedAttemptAsync(User user, DateTime now, CancellationToken cancellationToken)
    {
        user.FailedLoginCount++;

        if (user.FailedLoginCount < LoginLockout.MaxFailedAttempts)
        {
            await _users.SaveChangesAsync(cancellationToken);
            return new UnauthorizedException(InvalidCredentials);
        }

        user.LockedAt = now;
        await NotifyAdminsAsync(user, cancellationToken);
        await _users.SaveChangesAsync(cancellationToken);

        return new ForbiddenException(LockedMessage(user, now));
    }

    /// <summary>Tells every other active Admin that an account was locked, so it can be reviewed and unlocked.</summary>
    private async Task NotifyAdminsAsync(User user, CancellationToken cancellationToken)
    {
        var adminIds = await _users.GetActiveAdminIdsAsync(cancellationToken);

        await _users.AddNotificationsAsync(adminIds.Where(id => id != user.Id).Select(id => new Notification
        {
            UserId = id,
            Title = "Account locked",
            Message = $"The account of {user.FullName} ({user.Email}) was locked after " +
                      $"{LoginLockout.MaxFailedAttempts} failed login attempts.",
            Link = $"/users/{user.Id}"
        }), cancellationToken);
    }

    private static string LockedMessage(User user, DateTime now) =>
        user.Role.Name == RoleNames.Admin
            ? $"This account is locked after {LoginLockout.MaxFailedAttempts} incorrect password attempts. " +
              $"Try again in {Minutes(LoginLockout.MinutesUntilAutoUnlock(user, now))}."
            : $"This account is locked after {LoginLockout.MaxFailedAttempts} incorrect password attempts. " +
              "Please contact the administrator to unlock it.";

    private static string Minutes(int count) => count == 1 ? "1 minute" : $"{count} minutes";
}
