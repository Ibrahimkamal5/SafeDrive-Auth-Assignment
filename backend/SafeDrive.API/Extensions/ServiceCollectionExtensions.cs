using Microsoft.EntityFrameworkCore;
using SafeDrive.Infra.Data;

namespace SafeDrive.API.Extensions;

/// <summary>
/// Dependency Injection wiring for the whole solution (Onion Architecture).
/// The API is the only project that knows both Core and Infra:
///   Controllers depend on Core service interfaces (IXxxService),
///   Core services depend on Core repository interfaces (IXxxRepository),
///   Infra provides the concrete classes. This file connects interface -> implementation.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>Business services from SafeDrive.Core (Service layer).</summary>
    public static IServiceCollection AddCoreServices(this IServiceCollection services)
    {
        // Each ticket owner registers their services here as features land, for example:
        // services.AddScoped<ITripService, TripService>();          // #13 FR-10
        // services.AddScoped<IScoringService, ScoringService>();    // #19 FR-15
        return services;
    }

    /// <summary>Repositories, DbContext and external integrations from SafeDrive.Infra.</summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "Connection string 'DefaultConnection' is not configured. " +
                "Right-click SafeDrive.API > Manage User Secrets and add it (see backend/README.md).");
        }

        services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));   // #2

        // For example:
        // services.AddScoped<ITripRepository, TripRepository>();       // #13 FR-10
        // services.AddScoped<IEmailSender, SmtpEmailSender>();         // #29 FR-24
        return services;
    }
}
