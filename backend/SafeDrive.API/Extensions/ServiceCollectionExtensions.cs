using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;
using SafeDrive.Core.Jobs;
using SafeDrive.Core.Services;
using SafeDrive.Infra.Data;
using SafeDrive.Infra.External.Email;
using SafeDrive.Infra.External.Reports;
using SafeDrive.Infra.External.Security;
using SafeDrive.Infra.Repositories;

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
        services.AddScoped<IAuthService, AuthService>();                // #5 FR-02
        services.AddScoped<IUserService, UserService>();                // #4 FR-01
        services.AddScoped<IScoreRuleService, ScoreRuleService>();      // #11 FR-08
        services.AddScoped<IVehicleService, VehicleService>();          // #10 FR-07
        services.AddScoped<IDisputeService, DisputeService>();          // #25 FR-20, #26 FR-21
        services.AddScoped<IDriverScoreService, DriverScoreService>();  // #20 FR-16, #21 FR-17
        services.AddScoped<ICoachingSessionService, CoachingSessionService>(); // #27 FR-22, #28 FR-23
        services.AddScoped<IScheduledJobService, ScheduledJobService>(); // #23 background jobs
        services.AddScoped<IDriverService, DriverService>();            // #12 FR-09
        services.AddScoped<ITripService, TripService>();                // #13 FR-10, #16 FR-12, #17 FR-13, #18 FR-14
        services.AddScoped<IScoringService, ScoringService>();          // #19 FR-15
        services.AddScoped<IDashboardService, DashboardService>();      // #30 FR-25, #31 FR-26
        services.AddScoped<IScorecardService, ScorecardService>();      // #32 FR-27, #33 FR-28
        services.AddScoped<INotificationService, NotificationService>(); // #29 FR-24
        services.AddScoped<ISearchService, SearchService>();            // #81 top-bar search
        services.AddScoped<IDrivingEventService, DrivingEventService>(); // #72 FR-21 event list
        services.AddScoped<IAuditLogService, AuditLogService>();        // brief §10.1 audit log
        services.AddScoped<IBadgeService, BadgeService>();              // brief §10.1 leaderboard and badges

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

        // ---- Repositories ----
        services.AddScoped<IUserRepository, UserRepository>();         // #5 FR-02
        services.AddScoped<IRoleRepository, RoleRepository>();         // #4 FR-01
        services.AddScoped<IScoreRuleRepository, ScoreRuleRepository>(); // #11 FR-08
        services.AddScoped<IVehicleRepository, VehicleRepository>();    // #10 FR-07
        services.AddScoped<IDrivingEventRepository, DrivingEventRepository>(); // #25 FR-20, #26 FR-21
        services.AddScoped<IDriverScoreRepository, DriverScoreRepository>(); // #20 FR-16, #21 FR-17
        services.AddScoped<IDriverRepository, DriverRepository>();      // #12 FR-09
        services.AddScoped<ICoachingSessionRepository, CoachingSessionRepository>(); // #27 FR-22, #28 FR-23
        services.AddScoped<IScheduledJobRepository, ScheduledJobRepository>(); // #23 background jobs
        services.AddScoped<ITripRepository, TripRepository>();          // #13 FR-10
        services.AddScoped<IDashboardRepository, DashboardRepository>(); // #30 FR-25, #31 FR-26
        services.AddScoped<IScorecardRepository, ScorecardRepository>(); // #32 FR-27, #33 FR-28
        services.AddScoped<INotificationRepository, NotificationRepository>(); // #29 FR-24
        services.AddScoped<ISearchRepository, SearchRepository>();      // #81 top-bar search
        services.AddScoped<IAuditLogRepository, AuditLogRepository>();  // brief §10.1 audit log
        services.AddScoped<IBadgeRepository, BadgeRepository>();        // brief §10.1 leaderboard and badges

        // ---- Security ----
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.AddSingleton<ITokenService, JwtTokenService>();       // #5 FR-02
        services.AddSingleton<IPasswordHasher, IdentityPasswordHasher>();

        // ---- Email (#23 weekly scorecard; reused by notifications #29 FR-24) ----
        services.Configure<SmtpOptions>(configuration.GetSection(SmtpOptions.SectionName));
        services.AddScoped<IEmailSender, SmtpEmailSender>();

        // ---- Scorecard export (#33 FR-28): one writer per format ----
        services.AddSingleton<IScorecardReportWriter, ExcelScorecardWriter>();
        services.AddSingleton<IScorecardReportWriter, PdfScorecardWriter>();

        return services;
    }
}
