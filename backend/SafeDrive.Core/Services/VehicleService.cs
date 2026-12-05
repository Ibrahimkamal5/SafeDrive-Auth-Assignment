using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Vehicles;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class VehicleService : IVehicleService
{
    private readonly IVehicleRepository _vehicles;

    public VehicleService(IVehicleRepository vehicles)
    {
        _vehicles = vehicles;
    }

    // "abc-123 " and "ABC-123" must be the same plate.
    private static string NormalizePlate(string plate) => plate.Trim().ToUpperInvariant();

    private static VehicleDto ToDto(Vehicle v) => new()
    {
        Id = v.Id,
        PlateNumber = v.PlateNumber,
        Model = v.Model,
        Type = v.Type.ToString(),
        Year = v.Year,
        PhotoUrl = v.PhotoUrl
    };

    // The request is validated before it gets here ([AllowedValues], [Required]), so parsing cannot fail.
    private static void Apply(Vehicle vehicle, SaveVehicleDto request, string plate)
    {
        vehicle.PlateNumber = plate;
        vehicle.Model = request.Model.Trim();
        vehicle.Type = Enum.Parse<VehicleType>(request.Type);
        vehicle.Year = request.Year!.Value;
    }

    public async Task<PagedResult<VehicleDto>> SearchAsync(VehicleQuery query, CancellationToken cancellationToken = default)
    {
        var page = await _vehicles.SearchAsync(query, cancellationToken);
        return page.Map(ToDto);
    }

    public async Task<VehicleDto?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var vehicle = await _vehicles.GetByIdAsync(id, cancellationToken);
        return vehicle is null ? null : ToDto(vehicle);
    }

    public async Task<VehicleResult> CreateAsync(SaveVehicleDto request, CancellationToken cancellationToken = default)
    {
        var plate = NormalizePlate(request.PlateNumber);
        if (await _vehicles.PlateExistsAsync(plate, null, cancellationToken))
            return VehicleResult.Fail(VehicleError.DuplicatePlate);

        var vehicle = new Vehicle();
        Apply(vehicle, request, plate);

        await _vehicles.AddAsync(vehicle, cancellationToken);
        await _vehicles.SaveChangesAsync(cancellationToken);
        return VehicleResult.Success(ToDto(vehicle));
    }

    public async Task<VehicleResult> UpdateAsync(int id, SaveVehicleDto request, CancellationToken cancellationToken = default)
    {
        var vehicle = await _vehicles.GetByIdAsync(id, cancellationToken);
        if (vehicle is null) return VehicleResult.Fail(VehicleError.NotFound);

        var plate = NormalizePlate(request.PlateNumber);
        if (await _vehicles.PlateExistsAsync(plate, id, cancellationToken))
            return VehicleResult.Fail(VehicleError.DuplicatePlate);

        Apply(vehicle, request, plate);

        await _vehicles.SaveChangesAsync(cancellationToken);
        return VehicleResult.Success(ToDto(vehicle));
    }

    /// <summary>On success the result carries the deleted vehicle, so the caller can remove its photo file.</summary>
    public async Task<VehicleResult> DeleteAsync(int id, CancellationToken cancellationToken = default)
    {
        var vehicle = await _vehicles.GetByIdAsync(id, cancellationToken);
        if (vehicle is null) return VehicleResult.Fail(VehicleError.NotFound);

        // Trips keep their vehicle for history and reports, so a vehicle with trips cannot be deleted.
        if (await _vehicles.HasTripsAsync(id, cancellationToken))
            return VehicleResult.Fail(VehicleError.HasTrips);

        var deleted = ToDto(vehicle);
        _vehicles.Remove(vehicle);
        await _vehicles.SaveChangesAsync(cancellationToken);
        return VehicleResult.Success(deleted);
    }

    public async Task<VehicleResult> SetPhotoAsync(int id, string photoUrl, CancellationToken cancellationToken = default)
    {
        var vehicle = await _vehicles.GetByIdAsync(id, cancellationToken);
        if (vehicle is null) return VehicleResult.Fail(VehicleError.NotFound);

        vehicle.PhotoUrl = photoUrl;
        await _vehicles.SaveChangesAsync(cancellationToken);
        return VehicleResult.Success(ToDto(vehicle));
    }
}
