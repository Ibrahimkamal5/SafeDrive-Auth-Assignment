using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Interfaces.External;

namespace SafeDrive.Infra.Data.Seed;

/// <summary>
/// Brings the database up to date on startup: applies pending migrations (which also insert the
/// reference data) and then seeds demo data that is missing. Every seed step is idempotent.
/// </summary>
public static class DbInitializer
{
    public static async Task InitializeDatabaseAsync(this IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(DbInitializer));

        var pending = (await db.Database.GetPendingMigrationsAsync(cancellationToken)).ToList();
        if (pending.Count > 0)
        {
            logger.LogInformation("Applying {Count} pending migration(s): {Migrations}", pending.Count, string.Join(", ", pending));
        }

        await db.Database.MigrateAsync(cancellationToken);

        await SeedDemoAccountsAsync(db, passwordHasher, logger, cancellationToken);
    }

    private static async Task SeedDemoAccountsAsync(AppDbContext db, IPasswordHasher passwordHasher, ILogger logger, CancellationToken cancellationToken)
    {
        if (await db.Users.AnyAsync(cancellationToken))
        {
            return;
        }

        var passwordHash = passwordHasher.Hash(DemoAccounts.Password);
        var joined = DateTime.UtcNow.Date.AddMonths(-6);

        db.Users.AddRange(
            new User
            {
                RoleId = SeedData.AdminRoleId, FullName = "Fleet Administrator", Email = DemoAccounts.AdminEmail,
                PhoneNumber = "0790000001", PasswordHash = passwordHash, MustChangePassword = false
            },
            new User
            {
                RoleId = SeedData.SafetyManagerRoleId, FullName = "Lina Haddad", Email = DemoAccounts.Manager1Email,
                PhoneNumber = "0790000002", PasswordHash = passwordHash, MustChangePassword = false
            },
            new User
            {
                RoleId = SeedData.SafetyManagerRoleId, FullName = "Omar Khalil", Email = DemoAccounts.Manager2Email,
                PhoneNumber = "0790000003", PasswordHash = passwordHash, MustChangePassword = false
            },
            new User
            {
                RoleId = SeedData.DriverRoleId, FullName = "Yousef Saleh", Email = DemoAccounts.Driver1Email,
                PhoneNumber = "0790000004", PasswordHash = passwordHash, MustChangePassword = false,
                LicenceNumber = "DL-100001", JoinedAt = joined
            },
            new User
            {
                RoleId = SeedData.DriverRoleId, FullName = "Hamza Nasser", Email = DemoAccounts.Driver2Email,
                PhoneNumber = "0790000005", PasswordHash = passwordHash, MustChangePassword = false,
                LicenceNumber = "DL-100002", JoinedAt = joined.AddMonths(2)
            });

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Seeded demo accounts (admin, 2 safety managers, 2 drivers).");
    }
}
