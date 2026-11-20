using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Entities;

public class Vehicle
{
    public int Id { get; set; }

    /// <summary>Unique across the fleet.</summary>
    public string PlateNumber { get; set; } = string.Empty;

    public string Model { get; set; } = string.Empty;

    public VehicleType Type { get; set; }

    public short Year { get; set; }

    public string? PhotoUrl { get; set; }

    public ICollection<Trip> Trips { get; set; } = new List<Trip>();
}
