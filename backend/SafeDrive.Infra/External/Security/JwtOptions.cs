namespace SafeDrive.Infra.External.Security;

/// <summary>
/// "Jwt" section of the configuration. Issuer, audience and lifetime live in appsettings.json;
/// the signing <see cref="Key"/> is a secret and comes from user secrets (never committed).
/// </summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    /// <summary>HMAC-SHA256 signing key, at least 32 bytes.</summary>
    public string Key { get; set; } = string.Empty;

    public string Issuer { get; set; } = string.Empty;

    public string Audience { get; set; } = string.Empty;

    public int ExpiresMinutes { get; set; } = 120;
}
