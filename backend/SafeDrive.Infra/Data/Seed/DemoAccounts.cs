namespace SafeDrive.Infra.Data.Seed;

/// <summary>
/// Demo logins created on startup (brief §4: "List the demo logins in your README").
/// Development / demo only — every account uses the same password. The accounts carry the names of the
/// team members so the demo is easy to follow; the e-mails stay role-based so the role is obvious.
/// Ten drivers with different driving habits (brief §4: "at least 10 Drivers, some good, some risky");
/// <see cref="DemoHistory"/> gives each of them eight weeks of trips that match <see cref="DemoAccount.Profile"/>.
/// </summary>
public static class DemoAccounts
{
    public const string Password = "SafeDrive@123";

    public const string AdminEmail = "admin@safedrive.local";
    public const string Manager1Email = "manager1@safedrive.local";
    public const string Manager2Email = "manager2@safedrive.local";
    public const string Driver1Email = "driver1@safedrive.local";
    public const string Driver2Email = "driver2@safedrive.local";
    public const string Driver3Email = "driver3@safedrive.local";

    /// <summary>The demo accounts, one row per login. <see cref="DbInitializer"/> keeps them in sync.</summary>
    public static readonly IReadOnlyList<DemoAccount> All =
    [
        new(AdminEmail, "Ashraf Awwad", SeedData.AdminRoleId, "0790000001"),
        new(Manager1Email, "Anas Alnajjar", SeedData.SafetyManagerRoleId, "0790000002"),
        new(Manager2Email, "Rasmi Ghanem", SeedData.SafetyManagerRoleId, "0790000003"),
        new(Driver1Email, "Ibrahim Kamal", SeedData.DriverRoleId, "0790000004", "DL-100001", JoinedMonthsAgo: 6, DrivingProfile.Careful),
        new(Driver2Email, "Aya Al-Jayousi", SeedData.DriverRoleId, "0790000005", "DL-100002", JoinedMonthsAgo: 4, DrivingProfile.Average),
        new(Driver3Email, "Omar Khalil", SeedData.DriverRoleId, "0790000006", "DL-100003", JoinedMonthsAgo: 14, DrivingProfile.Risky),
        new("driver4@safedrive.local", "Hala Saleh", SeedData.DriverRoleId, "0790000007", "DL-100004", JoinedMonthsAgo: 20, DrivingProfile.Careful),
        new("driver5@safedrive.local", "Mahmoud Tarawneh", SeedData.DriverRoleId, "0790000008", "DL-100005", JoinedMonthsAgo: 9, DrivingProfile.Risky),
        new("driver6@safedrive.local", "Lina Haddad", SeedData.DriverRoleId, "0790000009", "DL-100006", JoinedMonthsAgo: 11, DrivingProfile.Careful),
        new("driver7@safedrive.local", "Yazan Ali", SeedData.DriverRoleId, "0790000010", "DL-100007", JoinedMonthsAgo: 7, DrivingProfile.Average),
        new("driver8@safedrive.local", "Khaled Odeh", SeedData.DriverRoleId, "0790000011", "DL-100008", JoinedMonthsAgo: 16, DrivingProfile.Average),
        new("driver9@safedrive.local", "Sara Nasser", SeedData.DriverRoleId, "0790000012", "DL-100009", JoinedMonthsAgo: 5, DrivingProfile.Careful),
        new("driver10@safedrive.local", "Fadi Qasem", SeedData.DriverRoleId, "0790000013", "DL-100010", JoinedMonthsAgo: 3, DrivingProfile.Risky)
    ];
}

/// <summary>One demo login. Licence number, join date and driving profile apply to drivers only.</summary>
public sealed record DemoAccount(
    string Email,
    string FullName,
    int RoleId,
    string PhoneNumber,
    string? LicenceNumber = null,
    int? JoinedMonthsAgo = null,
    DrivingProfile? Profile = null);

/// <summary>How a demo driver drives, which decides how many events their seeded trips have and how serious.</summary>
public enum DrivingProfile
{
    /// <summary>Few, mostly low-severity events: Low risk.</summary>
    Careful,

    /// <summary>A few events per trip: Medium risk.</summary>
    Average,

    /// <summary>Many events, often speeding and phone use at high severity: High risk.</summary>
    Risky
}
