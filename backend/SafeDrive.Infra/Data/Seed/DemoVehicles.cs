using SafeDrive.Core.Enums;

namespace SafeDrive.Infra.Data.Seed;

/// <summary>
/// The 8 demo vehicles (brief §4) created on startup, so a driver can pick one and start a trip right away (FR-10).
/// Development / demo only. <see cref="DbInitializer"/> adds the ones whose plate number is missing.
/// </summary>
public static class DemoVehicles
{
    /// <summary>Plate numbers are already normalized (trimmed, upper case), like the service stores them.</summary>
    public static readonly IReadOnlyList<DemoVehicle> All =
    [
        new("SD-1001", "Toyota Hiace", VehicleType.Van, 2022),
        new("SD-1002", "Hyundai H-1", VehicleType.Van, 2021),
        new("SD-2001", "Isuzu NPR", VehicleType.Truck, 2020),
        new("SD-2002", "Mitsubishi Fuso Canter", VehicleType.Truck, 2023),
        new("SD-3001", "Toyota Corolla", VehicleType.Car, 2024),
        new("SD-3002", "Kia Pegas", VehicleType.Car, 2023),
        new("SD-1003", "Ford Transit", VehicleType.Van, 2022),
        new("SD-2003", "Hino 300", VehicleType.Truck, 2021)
    ];
}

/// <summary>One demo vehicle.</summary>
public sealed record DemoVehicle(string PlateNumber, string Model, VehicleType Type, short Year);
