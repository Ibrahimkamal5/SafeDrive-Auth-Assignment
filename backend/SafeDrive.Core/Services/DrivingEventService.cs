
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class DrivingEventService : IDrivingEventService
{
    private readonly IDrivingEventRepository _repository;

    public DrivingEventService(IDrivingEventRepository repository)
    {
        _repository = repository;
    }

    public async Task<PagedResult<DrivingEventDto>> SearchAsync(
        DrivingEventQuery query,
        int userId,
        bool isStaff,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
        {
            throw new BadRequestException("Invalid user ID.");
        }

        if (query.From.HasValue &&
            query.To.HasValue &&
            query.From.Value > query.To.Value)
        {
            throw new BadRequestException(
                "The from date must be earlier than or equal to the to date.");
        }

        if (!string.Equals(query.SortBy, "occurredAt", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(query.SortBy, "severity", StringComparison.OrdinalIgnoreCase))
        {
            throw new BadRequestException(
                "SortBy must be occurredAt or severity.");
        }

        if (!string.Equals(query.SortDirection, "asc", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase))
        {
            throw new BadRequestException(
                "SortDirection must be asc or desc.");
        }

        // Drivers can only see their own events.
        // Ignore any driverId supplied by a driver in the query string.
        if (!isStaff)
        {
            query.DriverId = userId;
        }

        var result = await _repository.SearchAsync(
            query,
            cancellationToken);

        var items = result.Items
            .Select(e => DrivingEventDto.From(
                e,
                e.ReviewedBy?.FullName))
            .ToList();

        return new PagedResult<DrivingEventDto>(
            items,
            result.Page,
            result.PageSize,
            result.TotalCount);
    }
}
