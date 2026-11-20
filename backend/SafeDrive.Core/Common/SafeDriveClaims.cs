namespace SafeDrive.Core.Common;

/// <summary>Claim names written into the JWT and read back by the API (short JWT names, no URI mapping).</summary>
public static class SafeDriveClaims
{
    public const string UserId = "sub";
    public const string Email = "email";
    public const string Name = "name";
    public const string Role = "role";
    public const string MustChangePassword = "must_change_password";
}
