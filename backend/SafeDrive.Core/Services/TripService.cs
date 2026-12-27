using Microsoft.Extensions.Logging;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.DTOs.Trips;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

/// <summary>
/// Trip lifecycle (brief §3.3). FR-10: a driver starts a trip in a vehicle; the trip is In Progress and
/// a driver can have only one trip In Progress. A vehicle is also on one trip at a time: a second driver
/// cannot start a trip in a vehicle that is already on the road. The partial unique indexes
/// <c>UX_Trips_OneInProgressPerDriver</c> and <c>UX_Trips_OneInProgressPerVehicle</c> back both rules up for
/// two requests sent at the same moment (the unique violation becomes 409 in <c>GlobalExceptionHandler</c>).
/// FR-11 / FR-19: every saved driving event is also pushed to the live monitoring screen, and a high-severity
/// event notifies every Safety Manager (FR-24, in-app + email).
/// FR-12: the driver ends the trip with the distance driven; the trip is scored (FR-15) and the driver's
/// 30-day score is recalculated in a background job (FR-18).
/// FR-13 / FR-14: the trip list and trip details; a driver sees only their own trips, staff see every trip.
/// </summary>
public sealed class TripService : ITripService
{
    private readonly ITripRepository _trips;
    private readonly ILiveEventPublisher _liveEvents;
    private readonly INotificationService _notifications;
    private readonly IScoringService _scoring;
    private readonly IBackgroundJobQueue _jobs;
    private readonly ILogger<TripService> _logger;

    public TripService(
        ITripRepository trips,
        ILiveEventPublisher liveEvents,
        INotificationService notifications,
        IScoringService scoring,
        IBackgroundJobQueue jobs,
        ILogger<TripService> logger)
    {
        _trips = trips;
        _liveEvents = liveEvents;
        _notifications = notifications;
        _scoring = scoring;
        _jobs = jobs;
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

        if (await _trips.IsVehicleOnTripAsync(vehicleId, cancellationToken))
            throw new ConflictException("This vehicle is already on a trip in progress. Choose another vehicle.");

        var trip = new Trip
        {
            DriverId = driverId,
            VehicleId = vehicleId,
            StartedAt = DateTime.UtcNow,
            Status = TripStatus.InProgress
        };

        await _trips.AddAsync(trip, cancellationToken);
        await _trips.SaveChangesAsync(cancellationToken);

        await AnnounceTripChangedAsync(trip.Id, TripStatus.InProgress, cancellationToken);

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

        await AnnounceAsync(drivingEvent, cancellationToken);

        // Set after saving, so EF does not try to insert the (untracked) trip as well; the DTO reads its DriverId.
        drivingEvent.Trip = trip;
        return DrivingEventDto.From(drivingEvent);
    }

    public async Task<TripDto> EndAsync(int driverId, int tripId, EndTripRequest request, CancellationToken cancellationToken = default)
    {
        // Another driver's trip is a 404, not a 403, the same as for events.
        var trip = await _trips.GetForUpdateAsync(tripId, cancellationToken);
        if (trip is null || trip.DriverId != driverId)
            throw new NotFoundException("Trip not found.");

        if (trip.Status != TripStatus.InProgress)
            throw new BadRequestException("Only a trip that is in progress can be ended.");

        // The request is validated before it gets here ([Required], [Range]). The column keeps 2 decimals,
        // so round here and the answer shows the same value as the database.
        trip.DistanceKm = Math.Round(request.DistanceKm!.Value, 2, MidpointRounding.AwayFromZero);
        trip.EndedAt = DateTime.UtcNow;
        trip.Score = await _scoring.CalculateTripScoreAsync(trip.Events, cancellationToken);
        trip.Status = TripStatus.Completed;

        // All four change in one save: the CK_Trips_Status_Consistency check needs them to agree.
        await _trips.SaveChangesAsync(cancellationToken);

        // FR-18: the driver's 30-day score now has one more trip. Fire-and-forget, the same as a dismissed
        // event, so the driver does not wait for it.
        _jobs.EnqueueDriverScoreRecalculation(driverId);

        await AnnounceTripChangedAsync(trip.Id, TripStatus.Completed, cancellationToken);

        return TripDto.From(trip);
    }

    public async Task<PagedResult<TripDto>> SearchAsync(TripQuery query, int? onlyForDriverId, CancellationToken cancellationToken = default)
    {
        // Rules that involve two fields; each single field is already checked by the attributes on TripQuery.
        if (query.From > query.To)
            throw new BadRequestException("From must be on or before To.");

        if (query.MinScore > query.MaxScore)
            throw new BadRequestException("MinScore must be less than or equal to MaxScore.");

        return await _trips.SearchAsync(query, onlyForDriverId, cancellationToken);
    }

    public async Task<TripDetailsDto> GetDetailsAsync(int tripId, int? onlyForDriverId, CancellationToken cancellationToken = default)
    {
        // Another driver's trip is a 404, not a 403, so a driver cannot find out which trip ids exist.
        var trip = await _trips.GetDetailsAsync(tripId, cancellationToken);
        if (trip is null || (onlyForDriverId is not null && trip.DriverId != onlyForDriverId))
            throw new NotFoundException("Trip not found.");

        return TripDetailsDto.From(trip);
    }

    /// <summary>
    /// Tells the safety team about a saved event: FR-19 pushes it to the live monitoring screen, and FR-24 notifies
    /// every active Safety Manager (in-app + email) when its severity is High. The event is already saved, so a
    /// step that fails is logged and never turns the driver's request into an error.
    /// </summary>
    /// <summary>The trip is already saved: a failed push only delays the staff's count until its next refresh.</summary>
    private async Task AnnounceTripChangedAsync(int tripId, TripStatus status, CancellationToken cancellationToken)
    {
        try
        {
            await _liveEvents.PublishTripChangedAsync(tripId, status.ToString(), cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Trip {TripId} is {Status} but the change could not be pushed to the staff.", tripId, status);
        }
    }

    private async Task AnnounceAsync(DrivingEvent drivingEvent, CancellationToken cancellationToken)
    {
        Trip? trip;
        try
        {
            // Read back with the driver name and plate number the screen and the notification show.
            trip = await _trips.GetByIdAsync(drivingEvent.TripId, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Driving event {EventId} was saved but its trip could not be read for the live screen.", drivingEvent.Id);
            return;
        }

        if (trip is null)
        {
            return;
        }

        try
        {
            await _liveEvents.PublishAsync(LiveEventDto.From(drivingEvent, trip), cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Driving event {EventId} was saved but could not be pushed to the live screen.", drivingEvent.Id);
        }

        if (drivingEvent.Severity != Severity.High)
        {
            return;
        }

        try
        {
            await _notifications.NotifyRoleAsync(
                RoleNames.SafetyManager,
                "High-severity event",
                $"{trip.Driver.FullName} ({trip.Vehicle.PlateNumber}): {Describe(drivingEvent.Type)} at " +
                $"{drivingEvent.SpeedKmh:0.#} km/h on trip #{trip.Id}, {FleetTime.Format(drivingEvent.OccurredAt)}.",
                $"/events/{drivingEvent.Id}",
                cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "High-severity event {EventId} was saved but the Safety Managers could not be notified.", drivingEvent.Id);
        }
    }

    /// <summary>"HarshBraking" → "harsh braking", for notification text.</summary>
    private static string Describe(DrivingEventType type) => EventLabels.InSentence(type);

    /// <summary>"2026-12-05T10:15:00Z" arrives as UTC; a time with an offset is converted; one with no zone is taken as UTC.</summary>
    private static DateTime ToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
