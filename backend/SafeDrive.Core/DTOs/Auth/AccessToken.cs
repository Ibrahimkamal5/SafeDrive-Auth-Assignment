namespace SafeDrive.Core.DTOs.Auth;

/// <summary>A signed JWT and its UTC expiry, produced by <see cref="Interfaces.External.ITokenService"/>.</summary>
public sealed record AccessToken(string Token, DateTime ExpiresAt);
