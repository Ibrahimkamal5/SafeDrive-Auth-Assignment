using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using SafeDrive.Core.Common;

namespace SafeDrive.API.Filters;

/// <summary>
/// FR-01: a user created with a temporary password must change it before using the system.
/// While the token carries <c>must_change_password = true</c>, only actions marked
/// <see cref="AllowPendingPasswordChangeAttribute"/> (or anonymous ones) are allowed; the rest return 403.
/// Registered globally in Program.cs, so new controllers are covered automatically.
/// </summary>
public sealed class PasswordChangeRequiredFilter : IAuthorizationFilter
{
    public void OnAuthorization(AuthorizationFilterContext context)
    {
        var user = context.HttpContext.User;
        if (user.Identity?.IsAuthenticated != true)
        {
            return;
        }

        var mustChange = user.FindFirst(SafeDriveClaims.MustChangePassword)?.Value;
        if (!string.Equals(mustChange, "true", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var metadata = context.ActionDescriptor.EndpointMetadata;
        if (metadata.OfType<AllowPendingPasswordChangeAttribute>().Any() || metadata.OfType<IAllowAnonymous>().Any())
        {
            return;
        }

        context.Result = new ObjectResult(new ProblemDetails
        {
            Status = StatusCodes.Status403Forbidden,
            Title = "Password change required",
            Detail = "Change your temporary password with POST /api/auth/change-password before using the system."
        })
        {
            StatusCode = StatusCodes.Status403Forbidden
        };
    }
}
