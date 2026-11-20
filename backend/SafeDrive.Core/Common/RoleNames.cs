namespace SafeDrive.Core.Common;

/// <summary>
/// The three roles of the system (brief §2). Use these constants in [Authorize(Roles = ...)]
/// and in services, never string literals.
/// </summary>
public static class RoleNames
{
    public const string Admin = "Admin";
    public const string SafetyManager = "SafetyManager";
    public const string Driver = "Driver";

    /// <summary>Admin or SafetyManager, for endpoints both can use.</summary>
    public const string Staff = Admin + "," + SafetyManager;
}
