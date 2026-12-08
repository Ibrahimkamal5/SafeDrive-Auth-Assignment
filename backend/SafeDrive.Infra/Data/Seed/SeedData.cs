using SafeDrive.Core.Common;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;

namespace SafeDrive.Infra.Data.Seed;

/// <summary>
/// Reference data the application needs on first run. It is part of the migrations (HasData),
/// so every database has the same roles and score rules with the same ids.
/// Demo data (users, vehicles, trips, events, coaching, score history) is added by <see cref="DbInitializer"/>.
/// </summary>
public static class SeedData
{
    /// <summary>Fixed timestamp: HasData values must not change between migrations.</summary>
    private static readonly DateTime SeededAt = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    public const int AdminRoleId = 1;
    public const int SafetyManagerRoleId = 2;
    public const int DriverRoleId = 3;

    public static readonly Role[] Roles =
    {
        new() { Id = AdminRoleId, Name = RoleNames.Admin },
        new() { Id = SafetyManagerRoleId, Name = RoleNames.SafetyManager },
        new() { Id = DriverRoleId, Name = RoleNames.Driver }
    };

    /// <summary>Suggested penalty points; the Admin can change them at any time (FR-08).</summary>
    public static readonly ScoreRule[] ScoreRules =
    {
        new() { Id = 1, EventType = DrivingEventType.Speeding, PenaltyPoints = 10, IsActive = true, UpdatedAt = SeededAt },
        new() { Id = 2, EventType = DrivingEventType.HarshBraking, PenaltyPoints = 8, IsActive = true, UpdatedAt = SeededAt },
        new() { Id = 3, EventType = DrivingEventType.HarshAcceleration, PenaltyPoints = 6, IsActive = true, UpdatedAt = SeededAt },
        new() { Id = 4, EventType = DrivingEventType.SharpTurn, PenaltyPoints = 5, IsActive = true, UpdatedAt = SeededAt },
        new() { Id = 5, EventType = DrivingEventType.PhoneUse, PenaltyPoints = 15, IsActive = true, UpdatedAt = SeededAt }
    };
}
