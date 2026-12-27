using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SafeDrive.Core.Entities;

namespace SafeDrive.Infra.Data.Configurations;

public class TripConfiguration : IEntityTypeConfiguration<Trip>
{
    public void Configure(EntityTypeBuilder<Trip> builder)
    {
        builder.ToTable("Trips", t =>
        {
            t.HasCheckConstraint("CK_Trips_Status", "\"Status\" IN ('InProgress', 'Completed')");
            t.HasCheckConstraint("CK_Trips_DistanceKm", "\"DistanceKm\" >= 0");
            t.HasCheckConstraint("CK_Trips_Score", "\"Score\" BETWEEN 0 AND 100");
            t.HasCheckConstraint("CK_Trips_EndedAfterStart", "\"EndedAt\" >= \"StartedAt\"");
            // An InProgress trip has no end data; a Completed trip has all of it.
            t.HasCheckConstraint("CK_Trips_Status_Consistency",
                "(\"Status\" = 'InProgress' AND \"EndedAt\" IS NULL AND \"DistanceKm\" IS NULL AND \"Score\" IS NULL) " +
                "OR (\"Status\" = 'Completed' AND \"EndedAt\" IS NOT NULL AND \"DistanceKm\" IS NOT NULL AND \"Score\" IS NOT NULL)");
        });

        builder.HasKey(t => t.Id);

        builder.Property(t => t.StartedAt).HasDefaultValueSql("now()");
        builder.Property(t => t.DistanceKm).HasPrecision(8, 2);
        builder.Property(t => t.Score).HasPrecision(5, 2);
        builder.Property(t => t.Status).HasConversion<string>().HasMaxLength(15).IsRequired();

        // FR-10: a driver can have only ONE trip in progress (the API answers 409).
        builder.HasIndex(t => t.DriverId)
            .IsUnique()
            .HasFilter("\"Status\" = 'InProgress'")
            .HasDatabaseName("UX_Trips_OneInProgressPerDriver");

        // FR-10: a vehicle is on one trip at a time. Named, so the plain foreign-key index below stays.
        builder.HasIndex(t => t.VehicleId, "UX_Trips_OneInProgressPerVehicle")
            .IsUnique()
            .HasFilter("\"Status\" = 'InProgress'");
        builder.HasIndex(t => t.VehicleId);

        builder.HasIndex(t => new { t.DriverId, t.StartedAt });   // 30-day score, FR-13
        builder.HasIndex(t => t.StartedAt);                        // date-range filter

        builder.HasOne(t => t.Driver)
            .WithMany(u => u.Trips)
            .HasForeignKey(t => t.DriverId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(t => t.Vehicle)
            .WithMany(v => v.Trips)
            .HasForeignKey(t => t.VehicleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
