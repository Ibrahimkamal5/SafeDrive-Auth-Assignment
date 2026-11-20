using SafeDrive.Core.DTOs.Auth;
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

        var user = await _users.GetByEmailAsync(email, cancellationToken);
        if (user is null || !_passwordHasher.Verify(user.PasswordHash, request.Password))
        {
            throw new UnauthorizedException(InvalidCredentials);
        }

        // Checked only after the password is verified, so the account state is not exposed to strangers.
        if (!user.IsActive)
        {
            throw new ForbiddenException("This account is deactivated. Please contact the administrator.");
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
}
