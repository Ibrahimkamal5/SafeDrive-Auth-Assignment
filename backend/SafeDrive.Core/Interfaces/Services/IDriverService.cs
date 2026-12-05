using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;

namespace SafeDrive.Core.Interfaces.Services;

public interface IDriverService
{
    /// <summary>FR-09: one page of drivers with search, risk-level filter and sorting by name or score.</summary>
    Task<PagedResult<DriverDto>> SearchAsync(DriverQuery query, CancellationToken cancellationToken = default);
}
