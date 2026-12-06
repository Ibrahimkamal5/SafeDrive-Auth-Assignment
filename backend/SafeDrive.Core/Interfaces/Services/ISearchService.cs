using SafeDrive.Core.DTOs.Search;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>Top-bar search across drivers, trips and vehicles, limited by the caller's role (#81).</summary>
public interface ISearchService
{
    /// <summary>
    /// Staff get drivers, trips and vehicles; a driver gets only their own trips (the other groups are empty).
    /// Throws BadRequestException when the text is shorter than 2 or longer than 100 characters.
    /// </summary>
    Task<SearchResultDto> SearchAsync(string? text, int callerId, string? callerRole, CancellationToken cancellationToken = default);
}
