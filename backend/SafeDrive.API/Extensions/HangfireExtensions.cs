using Hangfire;
using Hangfire.PostgreSql;
using Microsoft.Extensions.Options;
using SafeDrive.API.Jobs;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Services;
using SafeDrive.Core.Jobs;

namespace SafeDrive.API.Extensions;

/// <summary>Hangfire with PostgreSQL storage, the Admin dashboard and the recurring jobs (brief §6.2, issue #23).</summary>
public static class HangfireExtensions
{
    public static IServiceCollection AddBackgroundJobs(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured.");
        var schedule = configuration.GetSection(JobScheduleOptions.SectionName).Get<JobScheduleOptions>() ?? new JobScheduleOptions();

        services.Configure<JobScheduleOptions>(configuration.GetSection(JobScheduleOptions.SectionName));

        services.AddHangfire(config => config
            .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
            .UseSimpleAssemblyNameTypeSerializer()
            .UseRecommendedSerializerSettings()
            .UsePostgreSqlStorage(
                options => options.UseNpgsqlConnection(connectionString),
                new PostgreSqlStorageOptions
                {
                    SchemaName = "hangfire",                   // own schema, next to the application tables
                    PrepareSchemaIfNecessary = true,           // creates its tables on first start
                    QueuePollInterval = TimeSpan.FromSeconds(2)
                }));

        services.AddHangfireServer(options => options.WorkerCount = Math.Max(1, schedule.WorkerCount));
        services.AddScoped<IBackgroundJobQueue, HangfireJobQueue>();
        services.AddScoped<IRecurringJobMonitor, HangfireRecurringJobMonitor>(); // job state for the shell (#81)
        return services;
    }

    /// <summary>Maps <c>/hangfire</c> (Admin only) and creates or updates the recurring jobs.</summary>
    public static WebApplication UseBackgroundJobs(this WebApplication app)
    {
        app.MapHangfireDashboard(HangfireDashboardAuthorization.Path, new DashboardOptions
        {
            DashboardTitle = "SafeDrive background jobs",
            Authorization = [new HangfireDashboardAuthorization()],
            DisplayStorageConnectionString = false,
            AppPath = null
        });

        var schedule = app.Services.GetRequiredService<IOptions<JobScheduleOptions>>().Value;
        var jobOptions = new RecurringJobOptions { TimeZone = ResolveTimeZone(schedule.TimeZone) };
        var recurring = app.Services.GetRequiredService<IRecurringJobManager>();

        recurring.AddOrUpdate<IScheduledJobService>(JobNames.RecalculateScores,
            j => j.RecalculateScoresAndFlagHighRiskAsync(CancellationToken.None), schedule.RecalculateScoresCron, jobOptions);
        recurring.AddOrUpdate<IScheduledJobService>(JobNames.WeeklyScorecard,
            j => j.SendWeeklyScorecardsAsync(CancellationToken.None), schedule.WeeklyScorecardCron, jobOptions);
        recurring.AddOrUpdate<IScheduledJobService>(JobNames.MissedSessions,
            j => j.MarkOverdueSessionsMissedAsync(CancellationToken.None), schedule.MissedSessionsCron, jobOptions);

        return app;
    }

    private static TimeZoneInfo ResolveTimeZone(string id)
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(id);
        }
        catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            return TimeZoneInfo.Utc;
        }
    }
}
