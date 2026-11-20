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
        // For example:
        // services.AddDbContext<AppDbContext>(o =>
        //     o.UseNpgsql(configuration.GetConnectionString("DefaultConnection")));   // #2
        // services.AddScoped<ITripRepository, TripRepository>();                       // #13 FR-10
        // services.AddScoped<IEmailSender, SmtpEmailSender>();                         // #29 FR-24
        return services;
    }
}
