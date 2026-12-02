using SafeDrive.Core.DTOs.Trips;

namespace SafeDrive.Core.Interfaces.Services;

public interface ITripService
{
    /// <summary>
    /// FR-10: starts a trip In Progress for the driver in the chosen vehicle.
    /// Throws <c>NotFoundException</c> (404) for an unknown vehicle and <c>ConflictException</c> (409)
    /// when the driver already has a trip In Progress.
    /// </summary>
    Task<TripDto> StartAsync(int driverId, StartTripRequest request, CancellationToken cancellationToken = default);

    /// <summary>The driver's trip that is In Progress, or null when there is none.</summary>
    Task<TripDto?> GetCurrentAsync(int driverId, CancellationToken cancellationToken = default);
}
