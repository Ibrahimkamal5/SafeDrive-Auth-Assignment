using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SafeDrive.Core.Entities;

namespace SafeDrive.Infra.Data.Configurations;

public class DrivingEventConfiguration : IEntityTypeConfiguration<DrivingEvent>
{
    public void Configure(EntityTypeBuilder<DrivingEvent> builder)
    {
        builder.ToTable("DrivingEvents", t =>
        {
            t.HasCheckConstraint("CK_DrivingEvents_Type",
                "\"Type\" IN ('Speeding', 'HarshBraking', 'HarshAcceleration', 'SharpTurn', 'PhoneUse')");
            t.HasCheckConstraint("CK_DrivingEvents_Severity", "\"Severity\" IN ('Low', 'Medium', 'High')");
            t.HasCheckConstraint("CK_DrivingEvents_ReviewStatus",
                "\"ReviewStatus\" IN ('New', 'Reviewed', 'Disputed', 'Accepted', 'Dismissed')");
            t.HasCheckConstraint("CK_DrivingEvents_SpeedKmh", "\"SpeedKmh\" BETWEEN 0 AND 400");
            t.HasCheckConstraint("CK_DrivingEvents_Latitude", "\"Latitude\" BETWEEN -90 AND 90");
            t.HasCheckConstraint("CK_DrivingEvents_Longitude", "\"Longitude\" BETWEEN -180 AND 180");
            // §5.1: Disputed / Accepted / Dismissed only come after a dispute, so they carry a reason and its time.
            t.HasCheckConstraint("CK_DrivingEvents_DisputeData",
                "(\"ReviewStatus\" IN ('New', 'Reviewed') AND \"DisputeReason\" IS NULL AND \"DisputedAt\" IS NULL) " +
                "OR (\"ReviewStatus\" IN ('Disputed', 'Accepted', 'Dismissed') AND \"DisputeReason\" IS NOT NULL AND \"DisputedAt\" IS NOT NULL)");
            // FR-21: a note is required for dismissing.
            t.HasCheckConstraint("CK_DrivingEvents_DismissNote", "\"ReviewStatus\" <> 'Dismissed' OR \"ReviewNote\" IS NOT NULL");
            // A decided dispute records who decided and when.
            t.HasCheckConstraint("CK_DrivingEvents_Decision",
                "\"ReviewStatus\" NOT IN ('Accepted', 'Dismissed') OR (\"ReviewedById\" IS NOT NULL AND \"ReviewedAt\" IS NOT NULL)");
        });

        builder.HasKey(e => e.Id);

        builder.Property(e => e.Type).HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(e => e.Severity).HasConversion<string>().HasMaxLength(10).IsRequired();
        builder.Property(e => e.SpeedKmh).HasPrecision(5, 1);
        builder.Property(e => e.Latitude).HasPrecision(9, 6);
        builder.Property(e => e.Longitude).HasPrecision(9, 6);
        builder.Property(e => e.ReviewStatus).HasConversion<string>().HasMaxLength(15).IsRequired();
        builder.Property(e => e.DisputeReason).HasMaxLength(1000);
        builder.Property(e => e.ReviewNote).HasMaxLength(1000);

        builder.HasIndex(e => e.OccurredAt);     // "events this week" KPI
        builder.HasIndex(e => e.ReviewStatus);   // disputes queue

        builder.HasOne(e => e.Trip)
            .WithMany(t => t.Events)
            .HasForeignKey(e => e.TripId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.ReviewedBy)
            .WithMany()
            .HasForeignKey(e => e.ReviewedById)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
