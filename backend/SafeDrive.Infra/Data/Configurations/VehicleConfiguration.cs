using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SafeDrive.Core.Entities;

namespace SafeDrive.Infra.Data.Configurations;

public class VehicleConfiguration : IEntityTypeConfiguration<Vehicle>
{
    public void Configure(EntityTypeBuilder<Vehicle> builder)
    {
        builder.ToTable("Vehicles", t =>
        {
            t.HasCheckConstraint("CK_Vehicles_Type", "\"Type\" IN ('Van', 'Truck', 'Car')");
            t.HasCheckConstraint("CK_Vehicles_Year", "\"Year\" BETWEEN 1980 AND 2100");
        });

        builder.HasKey(v => v.Id);

        builder.Property(v => v.PlateNumber).HasMaxLength(20).IsRequired();
        builder.Property(v => v.Model).HasMaxLength(100).IsRequired();
        builder.Property(v => v.Type).HasConversion<string>().HasMaxLength(10).IsRequired();
        builder.Property(v => v.PhotoUrl).HasMaxLength(500);

        builder.HasIndex(v => v.PlateNumber).IsUnique().HasDatabaseName("UQ_Vehicles_PlateNumber");
        builder.HasIndex(v => v.Type);   // FR-09 filter
    }
}
