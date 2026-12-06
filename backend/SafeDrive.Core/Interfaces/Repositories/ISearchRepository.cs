using SafeDrive.Core.DTOs.Search;

namespace SafeDrive.Core.Interfaces.Repositories;

/// <summary>Top-bar search (#81): case-insensitive "contains" matches, newest or best first, at most <c>take</c> rows.</summary>
public interface ISearchRepository
{
    Task<IReadOnlyList<SearchDriverHit>> FindDriversAsync(string text, int take, CancellationToken cancellationToken = default);

    /// <summary>Trips by id (when <paramref name="text"/> is a number), driver name or plate; <paramref name="driverId"/> limits them to one driver.</summary>
    Task<IReadOnlyList<SearchTripHit>> FindTripsAsync(string text, int? driverId, int take, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<SearchVehicleHit>> FindVehiclesAsync(string text, int take, CancellationToken cancellationToken = default);
}
