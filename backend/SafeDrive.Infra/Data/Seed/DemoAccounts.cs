namespace SafeDrive.Infra.Data.Seed;

/// <summary>
/// Demo logins created on first run (brief §4: "List the demo logins in your README").
/// Development / demo only — every account uses the same password.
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
}
