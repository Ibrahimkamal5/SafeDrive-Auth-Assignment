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
/// </summary>
public sealed class TripService : ITripService
{
    private readonly ITripRepository _trips;

    public TripService(ITripRepository trips)
    {
        _trips = trips;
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
}
