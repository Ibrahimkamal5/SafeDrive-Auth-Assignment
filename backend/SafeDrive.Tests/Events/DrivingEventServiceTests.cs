using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Services;

namespace SafeDrive.Tests.Events;

/// <summary>FR-21 event list: a driver only ever sees their own events; the query is validated first.</summary>
public class DrivingEventServiceTests
{
    private readonly RecordingEventRepository _repository = new();

    private DrivingEventService Service() => new(_repository);

    [Fact]
    public async Task A_driver_only_gets_their_own_events_whatever_driverId_they_send()
    {
        await Service().SearchAsync(new DrivingEventQuery { DriverId = 99 }, userId: 7, isStaff: false);

        Assert.Equal(7, _repository.LastQuery!.DriverId);
    }

    [Fact]
    public async Task Staff_can_filter_by_any_driver()
    {
        await Service().SearchAsync(new DrivingEventQuery { DriverId = 99 }, userId: 1, isStaff: true);

        Assert.Equal(99, _repository.LastQuery!.DriverId);
    }

    [Fact]
    public async Task Staff_without_a_driver_filter_get_every_driver()
    {
        await Service().SearchAsync(new DrivingEventQuery(), userId: 1, isStaff: true);

        Assert.Null(_repository.LastQuery!.DriverId);
    }

    [Fact]
    public async Task From_after_To_is_rejected_before_the_database_is_queried()
    {
        var query = new DrivingEventQuery
        {
            From = new DateTimeOffset(2026, 12, 10, 0, 0, 0, TimeSpan.Zero),
            To = new DateTimeOffset(2026, 12, 1, 0, 0, 0, TimeSpan.Zero)
        };

        await Assert.ThrowsAsync<BadRequestException>(() => Service().SearchAsync(query, userId: 1, isStaff: true));
        Assert.Null(_repository.LastQuery);
    }

    [Fact]
    public async Task Events_are_mapped_with_their_driver_and_reviewer()
    {
        _repository.Result =
        [
            new DrivingEvent
            {
                Id = 5,
                TripId = 3,
                Trip = new Trip { Id = 3, DriverId = 7 },
                Type = DrivingEventType.Speeding,
                Severity = Severity.High,
                ReviewStatus = ReviewStatus.Reviewed,
                ReviewedById = 2,
                ReviewedBy = new User { Id = 2, FullName = "Anas Alnajjar" }
            }
        ];

        var page = await Service().SearchAsync(new DrivingEventQuery(), userId: 1, isStaff: true);

        var item = Assert.Single(page.Items);
        Assert.Equal(7, item.DriverId);
        Assert.Equal("Speeding", item.Type);
        Assert.Equal("High", item.Severity);
        Assert.Equal("Anas Alnajjar", item.ReviewedByName);
        Assert.Equal(1, page.TotalCount);
    }

    /// <summary>Remembers the query it was given and returns prepared events.</summary>
    private sealed class RecordingEventRepository : IDrivingEventRepository
    {
        public DrivingEventQuery? LastQuery { get; private set; }

        public List<DrivingEvent> Result { get; set; } = [];

        public Task<PagedResult<DrivingEvent>> SearchAsync(DrivingEventQuery query, CancellationToken cancellationToken = default)
        {
            LastQuery = query;
            return Task.FromResult(new PagedResult<DrivingEvent>(Result, query.Page, query.PageSize, Result.Count));
        }

        public Task<DrivingEvent?> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task<DrivingEvent?> GetByIdWithTripEventsAsync(int id, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task<string?> GetUserFullNameAsync(int userId, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
