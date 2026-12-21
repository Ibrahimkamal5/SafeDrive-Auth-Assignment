using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Entities;

namespace SafeDrive.Infra.Data;

/// <summary>
/// EF Core database context for SafeDrive (PostgreSQL, Code First).
/// Table rules live in <c>Data/Configurations</c> (one Fluent API class per entity)
/// and must stay aligned with <c>database/01_schema.sql</c>.
/// </summary>
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Role> Roles => Set<Role>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<ScoreRule> ScoreRules => Set<ScoreRule>();
    public DbSet<Trip> Trips => Set<Trip>();
    public DbSet<DrivingEvent> DrivingEvents => Set<DrivingEvent>();
    public DbSet<CoachingSession> CoachingSessions => Set<CoachingSession>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<DriverScoreHistory> DriverScoreHistory => Set<DriverScoreHistory>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();                 // brief §10.1 (extra)
    public DbSet<Badge> Badges => Set<Badge>();                          // brief §10.1 (extra)
    public DbSet<DriverBadge> DriverBadges => Set<DriverBadge>();        // brief §10.1 (extra)

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Picks up every IEntityTypeConfiguration<T> in this assembly.
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
