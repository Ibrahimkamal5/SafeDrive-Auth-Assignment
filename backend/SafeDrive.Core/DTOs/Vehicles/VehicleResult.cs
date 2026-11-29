namespace SafeDrive.Core.DTOs.Vehicles;

public enum VehicleError { None, NotFound, DuplicatePlate, HasTrips }

/// <summary>Outcome of a vehicle command: the vehicle on success, otherwise the reason it failed.</summary>
public sealed record VehicleResult(VehicleDto? Vehicle, VehicleError Error)
{
    public bool Succeeded => Error == VehicleError.None;

    public static VehicleResult Success(VehicleDto? vehicle = null) => new(vehicle, VehicleError.None);
    public static VehicleResult Fail(VehicleError error) => new(null, error);
}
