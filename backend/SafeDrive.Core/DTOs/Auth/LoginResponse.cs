namespace SafeDrive.Core.DTOs.Auth;

/// <param name="Token">JWT to send as <c>Authorization: Bearer &lt;token&gt;</c>.</param>
/// <param name="ExpiresAt">UTC expiry; the Angular interceptor redirects to login after this time (FR-03).</param>
/// <param name="User">The signed-in user, so the client can show the name and route by role.</param>
public sealed record LoginResponse(string Token, DateTime ExpiresAt, UserSummaryDto User);
