using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Common;

/// <summary>
/// Account lockout rules for repeated failed logins (FR-02).
/// After <see cref="MaxFailedAttempts"/> consecutive wrong passwords the account is locked.
/// Drivers and Safety Managers stay locked until an Admin unlocks them; an Admin account unlocks
/// itself after <see cref="AdminAutoUnlockAfter"/>, so the system can never be left without an administrator.
/// </summary>
public static class LoginLockout
{
    public const int MaxFailedAttempts = 3;

    public static readonly TimeSpan AdminAutoUnlockAfter = TimeSpan.FromMinutes(15);

    /// <summary>True while the account cannot sign in. Expects the user to be loaded with its role.</summary>
    public static bool IsLocked(User user, DateTime utcNow) =>
        user.LockedAt is not null && (!IsAdmin(user) || utcNow < AutoUnlockAt(user));

    /// <summary>True when an Admin's lock has passed its waiting period and can be cleared.</summary>
    public static bool HasExpired(User user, DateTime utcNow) =>
        user.LockedAt is not null && IsAdmin(user) && utcNow >= AutoUnlockAt(user);

    /// <summary>Whole minutes (at least one) until a locked Admin account unlocks itself.</summary>
    public static int MinutesUntilAutoUnlock(User user, DateTime utcNow) =>
        Math.Max(1, (int)Math.Ceiling((AutoUnlockAt(user) - utcNow).TotalMinutes));

    /// <summary>Clears the lock and the failed-attempt counter.</summary>
    public static void Reset(User user)
    {
        user.FailedLoginCount = 0;
        user.LockedAt = null;
    }

    private static bool IsAdmin(User user) => user.Role?.Name == RoleNames.Admin;

    private static DateTime AutoUnlockAt(User user) => user.LockedAt!.Value + AdminAutoUnlockAfter;
}
