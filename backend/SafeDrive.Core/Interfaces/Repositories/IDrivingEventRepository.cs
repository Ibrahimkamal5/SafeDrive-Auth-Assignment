
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IDrivingEventRepository
{
    /// <summary>
    /// One event with its trip, tracked so its review status can change.
    /// </summary>
    Task<DrivingEvent?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// One event with its trip and all the trip's events,
    /// tracked, for decisions that recalculate the trip score.
    /// </summary>
    Task<DrivingEvent?> GetByIdWithTripEventsAsync(
        int id,
        CancellationToken cancellationToken = default);

    Task<string?> GetUserFullNameAsync(
        int userId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Searches driving events using filters, sorting, and pagination.
    /// </summary>
    Task<PagedResult<DrivingEvent>> SearchAsync(
        DrivingEventQuery query,
        CancellationToken cancellationToken = default);

    Task SaveChangesAsync(
        CancellationToken cancellationToken = default);
}
