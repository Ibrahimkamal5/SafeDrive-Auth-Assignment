using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace SafeDrive.Infra.Data;

/// <summary>
/// Used only by the EF Core tools (<c>dotnet ef migrations add ...</c>) so a migration can be created
/// without running the API or having user secrets. Creating a migration never connects to the database.
/// Set the environment variable <c>SAFEDRIVE_CONNECTION</c> to point the tools at a real database
/// (for example for <c>dotnet ef database update</c>).
/// </summary>
public class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    private const string DesignTimeConnection =
        "Host=localhost;Port=5432;Database=safedrive;Username=postgres;Password=postgres";

    public AppDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("SAFEDRIVE_CONNECTION") ?? DesignTimeConnection;

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        return new AppDbContext(options);
    }
}
