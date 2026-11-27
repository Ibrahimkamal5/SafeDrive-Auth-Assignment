namespace SafeDrive.Infra.Data.Seed;

/// <summary>
/// Demo logins created on startup (brief §4: "List the demo logins in your README").
/// Development / demo only — every account uses the same password. The accounts carry the names of the
/// team members so the demo is easy to follow; the e-mails stay role-based so the role is obvious.
/// The rest of the demo data (more drivers, vehicles, trips, events) is added by each feature owner.
/// </summary>
public static class DemoAccounts
{
    public const string Password = "SafeDrive@123";

    public const string AdminEmail = "admin@safedrive.local";
    public const string Manager1Email = "manager1@safedrive.local";
    public const string Manager2Email = "manager2@safedrive.local";
    public const string Driver1Email = "driver1@safedrive.local";
    public const string Driver2Email = "driver2@safedrive.local";

    /// <summary>The demo accounts, one row per login. <see cref="DbInitializer"/> keeps them in sync.</summary>
    public static readonly IReadOnlyList<DemoAccount> All =
    [
        new(AdminEmail, "Ashraf Awwad", SeedData.AdminRoleId, "0790000001"),
        new(Manager1Email, "Anas Alnajjar", SeedData.SafetyManagerRoleId, "0790000002"),
        new(Manager2Email, "Rasmi Ghanem", SeedData.SafetyManagerRoleId, "0790000003"),
        new(Driver1Email, "Ibrahim Kamal", SeedData.DriverRoleId, "0790000004", "DL-100001", JoinedMonthsAgo: 6),
        new(Driver2Email, "Aya Al-Jayousi", SeedData.DriverRoleId, "0790000005", "DL-100002", JoinedMonthsAgo: 4)
    ];
}

/// <summary>One demo login. Licence number and join date apply to drivers only.</summary>
public sealed record DemoAccount(
    string Email,
    string FullName,
    int RoleId,
    string PhoneNumber,
    string? LicenceNumber = null,
    int? JoinedMonthsAgo = null);
