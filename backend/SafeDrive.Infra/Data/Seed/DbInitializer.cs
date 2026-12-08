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
        await SeedDemoVehiclesAsync(db, logger, cancellationToken);
        await DemoHistory.SeedAsync(db, logger, cancellationToken);   // trips, events, disputes, coaching, scores
    }

    /// <summary>
    /// Adds the demo vehicles whose plate number is missing (FR-10: a driver needs a vehicle to start a trip).
    /// Vehicles the Admin edited or added are left untouched.
    /// </summary>
    private static async Task SeedDemoVehiclesAsync(AppDbContext db, ILogger logger, CancellationToken cancellationToken)
    {
        var plates = DemoVehicles.All.Select(v => v.PlateNumber).ToList();
        var existing = await db.Vehicles
            .Where(v => plates.Contains(v.PlateNumber))
            .Select(v => v.PlateNumber)
            .ToListAsync(cancellationToken);

        var missing = DemoVehicles.All.Where(v => !existing.Contains(v.PlateNumber)).ToList();
        if (missing.Count == 0)
        {
            return;
        }

        db.Vehicles.AddRange(missing.Select(v => new Vehicle
        {
            PlateNumber = v.PlateNumber,
            Model = v.Model,
            Type = v.Type,
            Year = v.Year
        }));

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Demo vehicles: {Created} created.", missing.Count);
    }

    /// <summary>
    /// Creates the demo accounts that are missing and keeps the names of existing ones in line with
    /// <see cref="DemoAccounts.All"/>, so every teammate's local database shows the same demo data.
    /// Passwords and any other data a user changed are left untouched.
    /// </summary>
    private static async Task SeedDemoAccountsAsync(AppDbContext db, IPasswordHasher passwordHasher, ILogger logger, CancellationToken cancellationToken)
    {
        var emails = DemoAccounts.All.Select(a => a.Email).ToList();
        var existing = await db.Users
            .Where(u => emails.Contains(u.Email))
            .ToDictionaryAsync(u => u.Email, cancellationToken);

        string? passwordHash = null;
        var created = 0;
        var renamed = 0;

        foreach (var account in DemoAccounts.All)
        {
            if (existing.TryGetValue(account.Email, out var user))
            {
                if (user.FullName != account.FullName)
                {
                    user.FullName = account.FullName;
                    renamed++;
                }

                continue;
            }

            passwordHash ??= passwordHasher.Hash(DemoAccounts.Password);
            db.Users.Add(new User
            {
                RoleId = account.RoleId,
                FullName = account.FullName,
                Email = account.Email,
                PhoneNumber = account.PhoneNumber,
                PasswordHash = passwordHash,
                MustChangePassword = false,
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
                LicenceNumber = account.LicenceNumber,
                JoinedAt = account.JoinedMonthsAgo is int months
                    ? DateTime.SpecifyKind(DateTime.UtcNow.Date.AddMonths(-months), DateTimeKind.Utc)
                    : null
            });
            created++;
        }

        if (created == 0 && renamed == 0)
        {
            return;
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Demo accounts: {Created} created, {Renamed} renamed.", created, renamed);
    }
}
