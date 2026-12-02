using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IDriverScoreRepository
{
    /// <summary>One driver, tracked so the service can update the score. Null if the id is not a driver.</summary>
    Task<User?> GetDriverAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>Every driver, tracked, ordered by id.</summary>
    Task<IReadOnlyList<User>> GetAllDriversAsync(CancellationToken cancellationToken = default);

    /// <summary>Score and distance of the driver's completed trips that ended at or after <paramref name="since"/> (read-only).</summary>
    Task<IReadOnlyList<TripScoreSample>> GetCompletedTripSamplesAsync(int driverId, DateTime since, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
