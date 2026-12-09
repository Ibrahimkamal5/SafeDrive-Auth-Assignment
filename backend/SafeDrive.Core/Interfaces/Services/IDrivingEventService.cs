
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;

namespace SafeDrive.Core.Interfaces.Services;

public interface IDrivingEventService
{
    Task<PagedResult<DrivingEventDto>> SearchAsync(
        DrivingEventQuery query,
        int userId,
        bool isStaff,
        CancellationToken cancellationToken = default);
}
