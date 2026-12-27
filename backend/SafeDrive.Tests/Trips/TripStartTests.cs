using Microsoft.Extensions.Logging.Abstractions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.DTOs.Trips;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;
using SafeDrive.Core.Services;
using SafeDrive.Tests.Fakes;

namespace SafeDrive.Tests.Trips;

/// <summary>FR-10: a driver has one trip in progress, and a vehicle is on one trip at a time.</summary>
public class TripStartTests
{
    private const int Driver = 4;
    private const int OtherDriver = 6;
    private const int Car = 1;
    private const int OtherCar = 2;

    private readonly InMemoryTripRepository _trips = new();
    private readonly RecordingLiveEventPublisher _live = new();

    private TripService Service() => new(
        _trips,
        _live,
        new RecordingNotificationService(),
        new ZeroPenaltyScoring(),
        new NullBackgroundJobQueue(),
        NullLogger<TripService>.Instance);

    private static StartTripRequest In(int vehicleId) => new() { VehicleId = vehicleId };

    [Fact]
    public async Task A_driver_starts_a_trip_in_a_free_vehicle()
    {
        var trip = await Service().StartAsync(Driver, In(Car));

        Assert.Equal("InProgress", trip.Status);
        Assert.Equal(Car, trip.VehicleId);
        Assert.Equal(new[] { (trip.Id, "InProgress") }, _live.TripChanges);   // the staff's count updates at once
    }

    [Fact]
    public async Task A_driver_cannot_have_two_trips_in_progress()
    {
        await Service().StartAsync(Driver, In(Car));

        var error = await Assert.ThrowsAsync<ConflictException>(() => Service().StartAsync(Driver, In(OtherCar)));
        Assert.Contains("already have a trip in progress", error.Message);
    }

    [Fact]
    public async Task A_second_driver_cannot_take_a_vehicle_that_is_on_a_trip()
    {
        await Service().StartAsync(OtherDriver, In(Car));

        var error = await Assert.ThrowsAsync<ConflictException>(() => Service().StartAsync(Driver, In(Car)));
        Assert.Contains("vehicle is already on a trip", error.Message);
        Assert.Single(_trips.All);   // nothing was saved for the second driver
        Assert.Single(_live.TripChanges);   // and nothing was announced for it
    }

    [Fact]
    public async Task The_vehicle_is_free_again_once_its_trip_has_ended()
    {
        await Service().StartAsync(OtherDriver, In(Car));
        _trips.All.Single().Status = TripStatus.Completed;

        var trip = await Service().StartAsync(Driver, In(Car));

        Assert.Equal(Driver, trip.DriverId);
    }

    [Fact]
    public async Task An_unknown_vehicle_is_not_found()
    {
        await Assert.ThrowsAsync<NotFoundException>(() => Service().StartAsync(Driver, In(99)));
    }
}

/// <summary>Trips kept in a list; two vehicles exist (ids 1 and 2).</summary>
internal sealed class InMemoryTripRepository : ITripRepository
{
    public List<Trip> All { get; } = [];

    private static readonly int[] Vehicles = [1, 2];

    public Task<Trip?> GetByIdAsync(int id, CancellationToken cancellationToken = default) =>
        Task.FromResult(All.FirstOrDefault(t => t.Id == id));

    public Task<Trip?> GetInProgressForDriverAsync(int driverId, CancellationToken cancellationToken = default) =>
        Task.FromResult(All.FirstOrDefault(t => t.DriverId == driverId && t.Status == TripStatus.InProgress));

    public Task<bool> HasTripInProgressAsync(int driverId, CancellationToken cancellationToken = default) =>
        Task.FromResult(All.Any(t => t.DriverId == driverId && t.Status == TripStatus.InProgress));

    public Task<bool> VehicleExistsAsync(int vehicleId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Vehicles.Contains(vehicleId));

    public Task<bool> IsVehicleOnTripAsync(int vehicleId, CancellationToken cancellationToken = default) =>
        Task.FromResult(All.Any(t => t.VehicleId == vehicleId && t.Status == TripStatus.InProgress));

    public Task AddAsync(Trip trip, CancellationToken cancellationToken = default)
    {
        trip.Id = All.Count + 1;
        trip.Driver = new User { Id = trip.DriverId, FullName = $"Driver {trip.DriverId}" };
        trip.Vehicle = new Vehicle { Id = trip.VehicleId, PlateNumber = $"SD-{trip.VehicleId}" };
        All.Add(trip);
        return Task.CompletedTask;
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;

    public Task<Trip?> FindAsync(int id, CancellationToken cancellationToken = default) => throw new NotSupportedException();

    public Task<Trip?> GetForUpdateAsync(int id, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task AddEventAsync(DrivingEvent drivingEvent, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<PagedResult<TripDto>> SearchAsync(
        TripQuery query, int? onlyForDriverId, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();

    public Task<Trip?> GetDetailsAsync(int id, CancellationToken cancellationToken = default) =>
        throw new NotSupportedException();
}

internal sealed class RecordingLiveEventPublisher : ILiveEventPublisher
{
    public List<(int TripId, string Status)> TripChanges { get; } = [];

    public Task PublishAsync(LiveEventDto liveEvent, CancellationToken cancellationToken = default) => Task.CompletedTask;

    public Task PublishTripChangedAsync(int tripId, string status, CancellationToken cancellationToken = default)
    {
        TripChanges.Add((tripId, status));
        return Task.CompletedTask;
    }
}

internal sealed class ZeroPenaltyScoring : IScoringService
{
    public Task<decimal> CalculateTripScoreAsync(
        IEnumerable<DrivingEvent> events, CancellationToken cancellationToken = default) => Task.FromResult(100m);
}

internal sealed class NullBackgroundJobQueue : IBackgroundJobQueue
{
    public string EnqueueScoreRecalculation() => "1";
    public string EnqueueWeeklyScorecards() => "1";
    public string EnqueueMissedSessionCheck() => "1";
    public string EnqueueDriverScoreRecalculation(int driverId) => "1";
}
