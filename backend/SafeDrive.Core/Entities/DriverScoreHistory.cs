namespace SafeDrive.Core.Entities;

/// <summary>One saved score per driver per day, used for the trend charts (FR-18, FR-26, FR-27).</summary>
public class DriverScoreHistory
{
    public int DriverId { get; set; }
    public User Driver { get; set; } = null!;

    public DateOnly Date { get; set; }

    public decimal Score { get; set; }
}
