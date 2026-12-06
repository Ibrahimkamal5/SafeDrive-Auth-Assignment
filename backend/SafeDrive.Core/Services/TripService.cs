using Microsoft.Extensions.Logging;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.DTOs.Trips;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

/// <summary>
/// Trip lifecycle (brief §3.3). FR-10: a driver starts a trip in a vehicle; the trip is In Progress and
/// a driver can have only one trip In Progress. The partial unique index
/// <c>UX_Trips_OneInProgressPerDriver</c> backs the rule up for two requests sent at the same moment
/// (the unique violation becomes 409 in <c>GlobalExceptionHandler</c>).
/// FR-11 / FR-19: every saved driving event is also pushed to the live monitoring screen.
/// </summary>
public sealed class TripService : ITripService
{
    private readonly ITripRepository _trips;
    private readonly ILiveEventPublisher _liveEvents;
    private readonly ILogger<TripService> _logger;

    public TripService(ITripRepository trips, ILiveEventPublisher liveEvents, ILogger<TripService> logger)
    {
        _trips = trips;
        _liveEvents = liveEvents;
        _logger = logger;
    }

    public async Task<TripDto> StartAsync(int driverId, StartTripRequest request, CancellationToken cancellationToken = default)
    {
        // The request is validated before it gets here ([Required]), so VehicleId has a value.
        var vehicleId = request.VehicleId!.Value;

        if (!await _trips.VehicleExistsAsync(vehicleId, cancellationToken))
            throw new NotFoundException("Vehicle not found.");

        if (await _trips.HasTripInProgressAsync(driverId, cancellationToken))
            throw new ConflictException("You already have a trip in progress. End it before starting a new one.");

        var trip = new Trip
        {
            DriverId = driverId,
            VehicleId = vehicleId,
            StartedAt = DateTime.UtcNow,
            Status = TripStatus.InProgress
        };

        await _trips.AddAsync(trip, cancellationToken);
        await _trips.SaveChangesAsync(cancellationToken);

        // Read it back with the driver name and plate number for the response.
        var saved = await _trips.GetByIdAsync(trip.Id, cancellationToken)
            ?? throw new NotFoundException("Trip not found.");
        return TripDto.From(saved);
    }

    public async Task<TripDto?> GetCurrentAsync(int driverId, CancellationToken cancellationToken = default)
    {
        var trip = await _trips.GetInProgressForDriverAsync(driverId, cancellationToken);
        return trip is null ? null : TripDto.From(trip);
    }

    /// <summary>How far ahead of the server clock an event may be stamped (the device clock can run a little fast).</summary>
    public static readonly TimeSpan AllowedClockSkew = TimeSpan.FromMinutes(1);

    public async Task<DrivingEventDto> AddEventAsync(int driverId, int tripId, AddDrivingEventRequest request, CancellationToken cancellationToken = default)
    {
        // Another driver's trip is a 404, not a 403, so a driver cannot find out which trip ids exist.
        var trip = await _trips.FindAsync(tripId, cancellationToken);
        if (trip is null || trip.DriverId != driverId)
            throw new NotFoundException("Trip not found.");

        if (trip.Status != TripStatus.InProgress)
            throw new BadRequestException("Events can only be added to a trip that is in progress.");

        // The request is validated before it gets here ([Required], [AllowedValues], [Range]).
        var occurredAt = ToUtc(request.OccurredAt!.Value);

        if (occurredAt < trip.StartedAt)
            throw new BadRequestException("OccurredAt cannot be before the trip started.");

        if (occurredAt > DateTime.UtcNow + AllowedClockSkew)
            throw new BadRequestException("OccurredAt cannot be in the future.");

        var drivingEvent = new DrivingEvent
        {
            TripId = trip.Id,
            Type = Enum.Parse<DrivingEventType>(request.Type!),
            Severity = Enum.Parse<Severity>(request.Severity!),
            SpeedKmh = request.SpeedKmh!.Value,
            Latitude = request.Latitude!.Value,
            Longitude = request.Longitude!.Value,
            OccurredAt = occurredAt,
            ReviewStatus = ReviewStatus.New
        };

        await _trips.AddEventAsync(drivingEvent, cancellationToken);
        await _trips.SaveChangesAsync(cancellationToken);

        await PublishLiveAsync(drivingEvent, cancellationToken);

        // Set after saving, so EF does not try to insert the (untracked) trip as well; the DTO reads its DriverId.
        drivingEvent.Trip = trip;
        return DrivingEventDto.From(drivingEvent);
    }

    /// <summary>
    /// FR-19: pushes the saved event to the live monitoring screen. The event is already saved, so a push that
    /// fails (no one connected is not a failure) is logged and never turns the driver's request into an error.
    /// </summary>
    private async Task PublishLiveAsync(DrivingEvent drivingEvent, CancellationToken cancellationToken)
    {
        try
        {
            // Read back with the driver name and plate number the screen shows.
            var trip = await _trips.GetByIdAsync(drivingEvent.TripId, cancellationToken);
            if (trip is not null)
            {
                await _liveEvents.PublishAsync(LiveEventDto.From(drivingEvent, trip), cancellationToken);
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Driving event {EventId} was saved but could not be pushed to the live screen.", drivingEvent.Id);
        }
    }

    /// <summary>"2026-12-05T10:15:00Z" arrives as UTC; a time with an offset is converted; one with no zone is taken as UTC.</summary>
    private static DateTime ToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
