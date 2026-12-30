using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SafeDrive.Core.Entities;

namespace SafeDrive.Infra.Data.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Users", t =>
        {
            t.HasCheckConstraint("CK_Users_CurrentScore", "\"CurrentScore\" BETWEEN 0 AND 100");
            t.HasCheckConstraint("CK_Users_RiskLevel", "\"RiskLevel\" IN ('Low', 'Medium', 'High')");
            // Score and risk level are set together, or both are "No data".
            t.HasCheckConstraint("CK_Users_Score_Risk_Together", "(\"CurrentScore\" IS NULL) = (\"RiskLevel\" IS NULL)");
            t.HasCheckConstraint("CK_Users_FailedLoginCount", "\"FailedLoginCount\" >= 0");
        });

        builder.HasKey(u => u.Id);

        builder.Property(u => u.FullName).HasMaxLength(100).IsRequired();
        builder.Property(u => u.Email).HasMaxLength(256).IsRequired();
        builder.Property(u => u.PasswordHash).HasMaxLength(500).IsRequired();
        builder.Property(u => u.PasswordResetTokenHash).HasMaxLength(64);
        builder.Property(u => u.PhoneNumber).HasMaxLength(20).IsRequired();
        builder.Property(u => u.PhotoUrl).HasMaxLength(500);
        builder.Property(u => u.LicenceNumber).HasMaxLength(50);
        builder.Property(u => u.CurrentScore).HasPrecision(5, 2);
        builder.Property(u => u.RiskLevel).HasConversion<string>().HasMaxLength(10);
        builder.Property(u => u.CreatedAt).HasDefaultValueSql("now()");
        builder.Property(u => u.FailedLoginCount).HasDefaultValue(0);

        builder.HasIndex(u => u.Email).IsUnique().HasDatabaseName("UQ_Users_Email");
        builder.HasIndex(u => u.LicenceNumber).IsUnique().HasDatabaseName("UQ_Users_LicenceNumber");
        builder.HasIndex(u => u.RiskLevel);   // FR-09 filter

        builder.HasOne(u => u.Role)
            .WithMany(r => r.Users)
            .HasForeignKey(u => u.RoleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
