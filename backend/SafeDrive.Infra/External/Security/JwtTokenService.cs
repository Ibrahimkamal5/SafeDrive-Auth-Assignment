using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Auth;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.External;

namespace SafeDrive.Infra.External.Security;

/// <summary>Creates HMAC-SHA256 signed JWTs carrying the user id, e-mail, name and role.</summary>
public sealed class JwtTokenService : ITokenService
{
    private readonly JwtOptions _options;
    private readonly SigningCredentials _signingCredentials;

    public JwtTokenService(IOptions<JwtOptions> options)
    {
        _options = options.Value;
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Key));
        _signingCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
    }

    public AccessToken CreateAccessToken(User user)
    {
        var now = DateTime.UtcNow;
        var expiresAt = now.AddMinutes(_options.ExpiresMinutes);

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _options.Issuer,
            Audience = _options.Audience,
            IssuedAt = now,
            NotBefore = now,
            Expires = expiresAt,
            SigningCredentials = _signingCredentials,
            Subject = new ClaimsIdentity(new[]
            {
                new Claim(SafeDriveClaims.UserId, user.Id.ToString()),
                new Claim(SafeDriveClaims.Email, user.Email),
                new Claim(SafeDriveClaims.Name, user.FullName),
                new Claim(SafeDriveClaims.Role, user.Role.Name),
                new Claim(SafeDriveClaims.MustChangePassword, user.MustChangePassword ? "true" : "false"),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            })
        };

        var token = new JsonWebTokenHandler().CreateToken(descriptor);
        return new AccessToken(token, expiresAt);
    }
}
