using Hangfire.Dashboard;
using SafeDrive.Core.Common;

namespace SafeDrive.API.Jobs;

/// <summary>
/// Admin-only access to the Hangfire dashboard. A browser cannot send the JWT header when it opens a page,
/// so the Admin opens <c>/hangfire?access_token=&lt;token&gt;</c> once. The JWT handler reads that token
/// (see AuthenticationExtensions), this filter checks the Admin role and keeps the token in an HttpOnly cookie
/// limited to <c>/hangfire</c>, so the dashboard's own pages and refresh calls keep working.
/// The cookie is removed at every login and at logout (<see cref="ClearCookie"/>), so it never outlives the
/// Admin's session on a shared computer.
/// </summary>
public sealed class HangfireDashboardAuthorization : IDashboardAuthorizationFilter
{
    public const string Path = "/hangfire";
    public const string CookieName = "safedrive_jobs";
    public const string QueryTokenName = "access_token";

    public bool Authorize(DashboardContext context)
    {
        var http = context.GetHttpContext();
        if (http.User.Identity?.IsAuthenticated != true || !http.User.IsInRole(RoleNames.Admin))
        {
            return false;
        }

        var token = http.Request.Query[QueryTokenName].ToString();
        if (!string.IsNullOrEmpty(token))
        {
            http.Response.Cookies.Append(CookieName, token, new CookieOptions
            {
                HttpOnly = true,
                Secure = true,
                SameSite = SameSiteMode.Strict,
                Path = Path,
                MaxAge = TimeSpan.FromHours(2)   // same lifetime as the JWT (Jwt:ExpiresMinutes)
            });
        }

        return true;
    }

    /// <summary>Removes the dashboard cookie: the next person on this browser must open the dashboard as Admin.</summary>
    public static void ClearCookie(HttpResponse response) =>
        response.Cookies.Delete(CookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = SameSiteMode.Strict,
            Path = Path
        });
}
