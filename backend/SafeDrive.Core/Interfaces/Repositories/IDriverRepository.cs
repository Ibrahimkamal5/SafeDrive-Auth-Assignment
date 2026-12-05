using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IDriverRepository
{
    /// <summary>One page of driver accounts matching the search, risk filter and sort (read-only, FR-09).</summary>
    Task<PagedResult<User>> SearchAsync(DriverQuery query, CancellationToken cancellationToken = default);
}
