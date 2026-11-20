using System.Security.Claims;
using SafeDrive.Core.Common;
using SafeDrive.Core.Exceptions;

namespace SafeDrive.API.Extensions;

public static class ClaimsPrincipalExtensions
{
    /// <summary>Id of the signed-in user, read from the JWT "sub" claim.</summary>
    public static int GetUserId(this ClaimsPrincipal user)
    {
        var value = user.FindFirst(SafeDriveClaims.UserId)?.Value;
        return int.TryParse(value, out var id)
            ? id
            : throw new UnauthorizedException("The access token does not contain a valid user id.");
    }

    /// <summary>Role of the signed-in user ("Admin", "SafetyManager" or "Driver").</summary>
    public static string? GetRole(this ClaimsPrincipal user) => user.FindFirst(SafeDriveClaims.Role)?.Value;
}
