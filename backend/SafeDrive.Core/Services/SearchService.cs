using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Search;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class SearchService : ISearchService
{
    private readonly ISearchRepository _repository;

    public SearchService(ISearchRepository repository)
    {
        _repository = repository;
    }

    public async Task<SearchResultDto> SearchAsync(
        string? text, int callerId, string? callerRole, CancellationToken cancellationToken = default)
    {
        var term = text?.Trim() ?? string.Empty;
        if (term.Length < SearchResultDto.MinLength || term.Length > SearchResultDto.MaxLength)
        {
            throw new BadRequestException(
                $"Search text must be between {SearchResultDto.MinLength} and {SearchResultDto.MaxLength} characters.");
        }

        const int take = SearchResultDto.MaxPerGroup;

        if (callerRole == RoleNames.Driver)
        {
            // "Own only" (brief §2): a driver finds their own trips and nothing about other people.
            var ownTrips = await _repository.FindTripsAsync(term, callerId, take, cancellationToken);
            return SearchResultDto.Empty with { Trips = ownTrips };
        }

        if (callerRole is not (RoleNames.Admin or RoleNames.SafetyManager))
        {
            return SearchResultDto.Empty;
        }

        var drivers = await _repository.FindDriversAsync(term, take, cancellationToken);
        var trips = await _repository.FindTripsAsync(term, null, take, cancellationToken);
        var vehicles = await _repository.FindVehiclesAsync(term, take, cancellationToken);
        return new SearchResultDto(drivers, trips, vehicles);
    }
}
