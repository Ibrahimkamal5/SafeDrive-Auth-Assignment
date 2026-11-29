namespace SafeDrive.Core.DTOs.Vehicles;

/// <summary>A vehicle as returned by the API (FR-07). <c>Type</c> is the name: Van, Truck or Car.</summary>
public sealed class VehicleDto
{
    public int Id { get; set; }
    public string PlateNumber { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public short Year { get; set; }
    public string? PhotoUrl { get; set; }
}
