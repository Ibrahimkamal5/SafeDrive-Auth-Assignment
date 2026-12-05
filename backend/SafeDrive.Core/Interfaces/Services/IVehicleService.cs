using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Vehicles;

namespace SafeDrive.Core.Interfaces.Services;

public interface IVehicleService
{
    /// <summary>FR-09: one page of vehicles with search, type filter and sorting.</summary>
    Task<PagedResult<VehicleDto>> SearchAsync(VehicleQuery query, CancellationToken cancellationToken = default);
    Task<VehicleDto?> GetByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<VehicleResult> CreateAsync(SaveVehicleDto request, CancellationToken cancellationToken = default);
    Task<VehicleResult> UpdateAsync(int id, SaveVehicleDto request, CancellationToken cancellationToken = default);
    Task<VehicleResult> DeleteAsync(int id, CancellationToken cancellationToken = default);
    Task<VehicleResult> SetPhotoAsync(int id, string photoUrl, CancellationToken cancellationToken = default);
}
