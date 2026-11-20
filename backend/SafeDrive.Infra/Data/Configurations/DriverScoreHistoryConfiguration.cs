using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SafeDrive.Core.Entities;

namespace SafeDrive.Infra.Data.Configurations;

public class DriverScoreHistoryConfiguration : IEntityTypeConfiguration<DriverScoreHistory>
{
    public void Configure(EntityTypeBuilder<DriverScoreHistory> builder)
    {
        builder.ToTable("DriverScoreHistory", t =>
            t.HasCheckConstraint("CK_DriverScoreHistory_Score", "\"Score\" BETWEEN 0 AND 100"));

        // Brief §4: one row per driver per day.
        builder.HasKey(h => new { h.DriverId, h.Date });

        builder.Property(h => h.Score).HasPrecision(5, 2);

        builder.HasOne(h => h.Driver)
            .WithMany(u => u.ScoreHistory)
            .HasForeignKey(h => h.DriverId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
