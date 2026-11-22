namespace SafeDrive.API.Filters;

/// <summary>
/// Marks an action that a user who still has a temporary password may call
/// (for example change-password and me). Every other action answers 403 until the password is changed.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class AllowPendingPasswordChangeAttribute : Attribute;
