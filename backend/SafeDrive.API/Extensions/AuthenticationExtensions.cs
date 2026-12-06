using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;
using SafeDrive.API.Hubs;
using SafeDrive.API.Jobs;
using SafeDrive.Core.Common;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.External.Security;

namespace SafeDrive.API.Extensions;

public static class AuthenticationExtensions
{
    /// <summary>
    /// JWT bearer authentication + secure-by-default authorization: every endpoint requires a valid token
    /// unless it is marked <c>[AllowAnonymous]</c> (brief §2: "There are no public pages").
    /// A missing or invalid token returns 401 (FR-02).
    /// </summary>
    public static IServiceCollection AddJwtAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        var jwt = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();

        if (string.IsNullOrWhiteSpace(jwt.Key) || Encoding.UTF8.GetByteCount(jwt.Key) < 32)
        {
            throw new InvalidOperationException(
                "Jwt:Key is missing or shorter than 32 bytes. " +
                "Right-click SafeDrive.API > Manage User Secrets and add it (see backend/README.md).");
        }

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;   // keep the short claim names ("sub", "role", ...)
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = jwt.Issuer,
                    ValidateAudience = true,
                    ValidAudience = jwt.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromMinutes(1),
                    NameClaimType = SafeDriveClaims.Name,
                    RoleClaimType = SafeDriveClaims.Role   // makes [Authorize(Roles = RoleNames.Admin)] work
                };
                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = ReadBrowserToken,
                    OnTokenValidated = RejectStaleTokensAsync
                };
            });

        services.AddAuthorization(options =>
        {
            options.FallbackPolicy = new AuthorizationPolicyBuilder()
                .RequireAuthenticatedUser()
                .Build();
        });

        return services;
    }

    /// <summary>
    /// Two browser features cannot add the Authorization header, so for their paths only the token may come from
    /// the query string (every other path accepts the header only):
    /// <list type="bullet">
    /// <item>the Hangfire dashboard (#23): <c>/hangfire?access_token=</c>, or the HttpOnly cookie that
    /// <see cref="HangfireDashboardAuthorization"/> sets for Admins;</item>
    /// <item>the live monitoring hub (FR-19): the SignalR client sends <c>?access_token=</c> on WebSockets.</item>
    /// </list>
    /// </summary>
    private static Task ReadBrowserToken(MessageReceivedContext context)
    {
        var request = context.Request;
        string? token = null;

        if (request.Path.StartsWithSegments(SafetyHub.Path))
        {
            token = request.Query["access_token"].ToString();
        }
        else if (request.Path.StartsWithSegments(HangfireDashboardAuthorization.Path))
        {
            token = request.Query[HangfireDashboardAuthorization.QueryTokenName].ToString();
            if (string.IsNullOrEmpty(token))
            {
                request.Cookies.TryGetValue(HangfireDashboardAuthorization.CookieName, out token);
            }
        }

        if (!string.IsNullOrEmpty(token))
        {
            context.Token = token;
        }

        return Task.CompletedTask;
    }

    /// <summary>
    /// FR-06: a token stays valid for its whole lifetime, so a deactivated account or a changed role would
    /// otherwise keep working until it expires. Each request re-checks the account (one primary-key lookup):
    /// deactivated, deleted, or role changed since the token was issued → 401, and the client logs in again.
    /// </summary>
    private static async Task RejectStaleTokensAsync(TokenValidatedContext context)
    {
        var principal = context.Principal;
        if (!int.TryParse(principal?.FindFirst(SafeDriveClaims.UserId)?.Value, out var userId))
        {
            context.Fail("The token has no valid user id.");
            return;
        }

        var users = context.HttpContext.RequestServices.GetRequiredService<IUserRepository>();
        var state = await users.GetAccessStateAsync(userId, context.HttpContext.RequestAborted);

        if (state is null || !state.IsActive)
        {
            context.Fail("The account no longer exists or has been deactivated.");
            return;
        }

        if (!string.Equals(state.Role, principal!.FindFirst(SafeDriveClaims.Role)?.Value, StringComparison.Ordinal))
        {
            context.Fail("The account role has changed. Log in again.");
        }
    }
}
