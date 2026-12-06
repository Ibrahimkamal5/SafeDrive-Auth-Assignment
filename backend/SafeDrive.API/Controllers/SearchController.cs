using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.DTOs.Search;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Top-bar search (#81). Admins and Safety Managers find drivers, trips and vehicles; a driver finds only their own
/// trips. Each group returns at most five matches.
/// </summary>
[ApiController]
[Route("api/search")]
[Authorize]
[Produces("application/json")]
public sealed class SearchController : ControllerBase
{
    private readonly ISearchService _searchService;

    public SearchController(ISearchService searchService)
    {
        _searchService = searchService;
    }

    /// <summary>Searches by name, e-mail, licence, trip number, plate or model.</summary>
    /// <param name="q">The text to find (2-100 characters).</param>
    /// <param name="cancellationToken">Cancels the request.</param>
    /// <response code="200">Matches grouped as drivers, trips and vehicles (empty groups for a driver).</response>
    /// <response code="400">q is missing, shorter than 2 or longer than 100 characters.</response>
    /// <response code="401">Missing or invalid token.</response>
    [HttpGet]
    [ProducesResponseType<SearchResultDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<SearchResultDto>> Search([FromQuery] string? q, CancellationToken cancellationToken) =>
        Ok(await _searchService.SearchAsync(q, User.GetUserId(), User.GetRole(), cancellationToken));
}
