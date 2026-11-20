using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SafeDrive.Core.Entities;
using SafeDrive.Infra.Data.Seed;

namespace SafeDrive.Infra.Data.Configurations;

public class ScoreRuleConfiguration : IEntityTypeConfiguration<ScoreRule>
{
    public void Configure(EntityTypeBuilder<ScoreRule> builder)
    {
        builder.ToTable("ScoreRules", t =>
        {
            t.HasCheckConstraint("CK_ScoreRules_EventType",
                "\"EventType\" IN ('Speeding', 'HarshBraking', 'HarshAcceleration', 'SharpTurn', 'PhoneUse')");
            t.HasCheckConstraint("CK_ScoreRules_PenaltyPoints", "\"PenaltyPoints\" BETWEEN 0 AND 100");
        });

        builder.HasKey(r => r.Id);

        builder.Property(r => r.EventType).HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(r => r.UpdatedAt).HasDefaultValueSql("now()");

        // Brief §4: one rule per event type.
        builder.HasIndex(r => r.EventType).IsUnique().HasDatabaseName("UQ_ScoreRules_EventType");

        builder.HasData(SeedData.ScoreRules);
    }
}
