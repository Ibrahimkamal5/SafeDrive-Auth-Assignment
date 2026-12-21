using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SafeDrive.Core.Common;
using SafeDrive.Core.Entities;

namespace SafeDrive.Infra.Data.Configurations;

/// <summary>Matches "Badges" in database/02_optional_extras.sql; the three badges are seed data.</summary>
public class BadgeConfiguration : IEntityTypeConfiguration<Badge>
{
    public void Configure(EntityTypeBuilder<Badge> builder)
    {
        builder.ToTable("Badges");

        builder.HasKey(b => b.Id);

        builder.Property(b => b.Name).HasMaxLength(50).IsRequired();
        builder.Property(b => b.Description).HasMaxLength(300).IsRequired();
        builder.Property(b => b.Icon).HasMaxLength(100).IsRequired();

        builder.HasIndex(b => b.Name).IsUnique();

        builder.HasData(
            new Badge
            {
                Id = BadgeIds.SmoothDriver,
                Name = "Smooth Driver",
                Description = "A week of driving (at least 3 trips) with no harsh braking.",
                Icon = "smooth"
            },
            new Badge
            {
                Id = BadgeIds.CleanMonth,
                Name = "Clean Month",
                Description = "A score of 90 or more every day for 30 days.",
                Icon = "clean"
            },
            new Badge
            {
                Id = BadgeIds.MostImproved,
                Name = "Most Improved",
                Description = "The biggest score increase in the fleet over a month.",
                Icon = "improved"
            });
    }
}

/// <summary>Matches "DriverBadges" in database/02_optional_extras.sql.</summary>
public class DriverBadgeConfiguration : IEntityTypeConfiguration<DriverBadge>
{
    public void Configure(EntityTypeBuilder<DriverBadge> builder)
    {
        builder.ToTable("DriverBadges");

        builder.HasKey(d => d.Id);

        builder.Property(d => d.EarnedAt).HasDefaultValueSql("now()");

        // A badge can be earned again later, but never twice at the same moment.
        builder.HasIndex(d => new { d.DriverId, d.BadgeId, d.EarnedAt }).IsUnique();
        // "When was this badge last awarded?" (Most Improved is awarded once a month).
        builder.HasIndex(d => new { d.BadgeId, d.EarnedAt });

        builder.HasOne(d => d.Driver)
            .WithMany()
            .HasForeignKey(d => d.DriverId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(d => d.Badge)
            .WithMany(b => b.Awards)
            .HasForeignKey(d => d.BadgeId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
