using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SafeDrive.Core.Entities;

namespace SafeDrive.Infra.Data.Configurations;

public class CoachingSessionConfiguration : IEntityTypeConfiguration<CoachingSession>
{
    public void Configure(EntityTypeBuilder<CoachingSession> builder)
    {
        builder.ToTable("CoachingSessions", t =>
        {
            t.HasCheckConstraint("CK_CoachingSessions_Status", "\"Status\" IN ('Scheduled', 'Completed', 'Missed')");
            t.HasCheckConstraint("CK_CoachingSessions_DifferentPeople", "\"DriverId\" <> \"ManagerId\"");
            // §5.2: Completed requires notes.
            t.HasCheckConstraint("CK_CoachingSessions_CompletedNotes", "\"Status\" <> 'Completed' OR \"Notes\" IS NOT NULL");
        });

        builder.HasKey(s => s.Id);

        builder.Property(s => s.Topic).HasMaxLength(200).IsRequired();
        builder.Property(s => s.Status).HasConversion<string>().HasMaxLength(15).IsRequired();
        builder.Property(s => s.Notes).HasMaxLength(2000);
        builder.Property(s => s.CreatedAt).HasDefaultValueSql("now()");

        builder.HasIndex(s => new { s.DriverId, s.ScheduledAt });

        builder.HasOne(s => s.Driver)
            .WithMany(u => u.CoachingSessionsAsDriver)
            .HasForeignKey(s => s.DriverId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.Manager)
            .WithMany(u => u.CoachingSessionsAsManager)
            .HasForeignKey(s => s.ManagerId)
            .OnDelete(DeleteBehavior.Restrict);

        // Many-to-many with DrivingEvent through the junction table CoachingSessionEvents.
        builder.HasMany(s => s.Events)
            .WithMany(e => e.CoachingSessions)
            .UsingEntity<Dictionary<string, object>>(
                "CoachingSessionEvents",
                right => right.HasOne<DrivingEvent>().WithMany().HasForeignKey("DrivingEventId").OnDelete(DeleteBehavior.Cascade),
                left => left.HasOne<CoachingSession>().WithMany().HasForeignKey("CoachingSessionId").OnDelete(DeleteBehavior.Cascade),
                join =>
                {
                    join.ToTable("CoachingSessionEvents");
                    join.HasKey("CoachingSessionId", "DrivingEventId");
                });
    }
}
