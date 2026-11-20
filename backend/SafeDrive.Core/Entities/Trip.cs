using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Entities;

/// <summary>
/// One drive of one driver in one vehicle. While <see cref="TripStatus.InProgress"/> it has no end data;
/// when <see cref="TripStatus.Completed"/> it has end time, distance and score (enforced in the database).
/// </summary>
public class Trip
{
    public int Id { get; set; }

    public int DriverId { get; set; }
    public User Driver { get; set; } = null!;

    public int VehicleId { get; set; }
    public Vehicle Vehicle { get; set; } = null!;

    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? EndedAt { get; set; }

    public decimal? DistanceKm { get; set; }

    /// <summary>max(0, 100 - penalty points of the non-dismissed events) (FR-15).</summary>
    public decimal? Score { get; set; }

    public TripStatus Status { get; set; } = TripStatus.InProgress;

    public ICollection<DrivingEvent> Events { get; set; } = new List<DrivingEvent>();
}
