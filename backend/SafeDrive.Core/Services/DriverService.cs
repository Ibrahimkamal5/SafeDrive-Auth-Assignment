using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

/// <summary>The drivers list for staff (FR-09). Scores and risk levels are written by <see cref="DriverScoreService"/>.</summary>
public sealed class DriverService : IDriverService
{
    private readonly IDriverRepository _drivers;

    public DriverService(IDriverRepository drivers)
    {
        _drivers = drivers;
    }

    public async Task<PagedResult<DriverDto>> SearchAsync(DriverQuery query, CancellationToken cancellationToken = default)
    {
        var page = await _drivers.SearchAsync(query, cancellationToken);
        return page.Map(DriverDto.From);
    }
}
