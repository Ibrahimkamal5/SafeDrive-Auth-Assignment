using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IDriverScoreRepository
{
    /// <summary>One driver, tracked so the service can update the score. Null if the id is not a driver.</summary>
    Task<User?> GetDriverAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>Every driver, tracked, ordered by id.</summary>
    Task<IReadOnlyList<User>> GetAllDriversAsync(CancellationToken cancellationToken = default);

    /// <summary>True when the id belongs to a driver account (read-only).</summary>
    Task<bool> DriverExistsAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>Score and distance of the driver's completed trips that ended at or after <paramref name="since"/> (read-only).</summary>
    Task<IReadOnlyList<TripScoreSample>> GetCompletedTripSamplesAsync(int driverId, DateTime since, CancellationToken cancellationToken = default);

    /// <summary>
    /// The history rows saved on <paramref name="date"/>, tracked and keyed by driver id, so a recalculation can
    /// update the row of the day instead of adding a second one. Pass <paramref name="driverId"/> to load one driver only.
    /// </summary>
    Task<Dictionary<int, DriverScoreHistory>> GetHistoryRowsAsync(DateOnly date, int? driverId = null, CancellationToken cancellationToken = default);

    void AddHistoryRow(DriverScoreHistory row);

    void RemoveHistoryRow(DriverScoreHistory row);

    /// <summary>The driver's saved daily scores from <paramref name="from"/> to <paramref name="to"/> (inclusive), oldest first.</summary>
    Task<IReadOnlyList<ScoreHistoryPointDto>> GetHistoryAsync(int driverId, DateOnly from, DateOnly to, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
