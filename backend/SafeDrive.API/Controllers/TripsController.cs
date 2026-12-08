using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Extensions;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.DTOs.Trips;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Trips. A driver starts a trip in a vehicle (FR-10), reads the trip that is In Progress, sends driving events
/// (FR-11) and ends the trip (FR-12). Everyone signed in reads the trip list (FR-13) and trip details (FR-14):
/// a driver only their own trips, Admins and Safety Managers every trip.
/// </summary>
[ApiController]
[Route("api/trips")]
[Authorize]
[Produces("application/json")]
public sealed class TripsController : ControllerBase
{
    private readonly ITripService _tripService;

    public TripsController(ITripService tripService)
    {
        _tripService = tripService;
    }

    /// <summary>
    /// One page of trips (FR-13): filter by driver, vehicle, start date, score and status; sort by start time,
    /// score or distance. A driver gets only their own trips; Admins and Safety Managers get every trip.
    /// </summary>
    /// <response code="200">The page of trips, newest first by default.</response>
    /// <response code="400">Invalid paging, filter or sort value, From after To, or MinScore above MaxScore.</response>
    /// <response code="401">Missing or invalid token.</response>
    [HttpGet]
    [ProducesResponseType<PagedResult<TripDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PagedResult<TripDto>>> Search([FromQuery] TripQuery query, CancellationToken cancellationToken) =>
        Ok(await _tripService.SearchAsync(query, OnlyForDriverId(), cancellationToken));

    /// <summary>One trip with all its events, oldest first, for the event list and the map (FR-14).</summary>
    /// <response code="200">The trip and its events (dismissed events included, with their review status).</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="404">No trip with this id, or another driver's trip when the caller is a driver.</response>
    [HttpGet("{id:int}")]
    [ProducesResponseType<TripDetailsDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TripDetailsDto>> GetDetails(int id, CancellationToken cancellationToken) =>
        Ok(await _tripService.GetDetailsAsync(id, OnlyForDriverId(), cancellationToken));

    /// <summary>Starts a trip In Progress for the signed-in driver in the chosen vehicle (FR-10).</summary>
    /// <response code="201">The new trip (status InProgress); the Location header points to it.</response>
    /// <response code="400">VehicleId is missing or invalid.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not a driver.</response>
    /// <response code="404">No vehicle with this id.</response>
    /// <response code="409">The driver already has a trip in progress.</response>
    [HttpPost]
    [Authorize(Roles = RoleNames.Driver)]
    [ProducesResponseType<TripDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<TripDto>> Start(StartTripRequest request, CancellationToken cancellationToken)
    {
        var trip = await _tripService.StartAsync(User.GetUserId(), request, cancellationToken);

        // The Location header points to the trip details (FR-14).
        return Created($"/api/trips/{trip.Id}", trip);
    }

    /// <summary>The signed-in driver's trip that is In Progress, so the app can resume it after a reload.</summary>
    /// <response code="200">The trip in progress.</response>
    /// <response code="204">The driver has no trip in progress.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not a driver.</response>
    [HttpGet("current")]
    [Authorize(Roles = RoleNames.Driver)]
    [ProducesResponseType<TripDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<TripDto>> GetCurrent(CancellationToken cancellationToken)
    {
        var trip = await _tripService.GetCurrentAsync(User.GetUserId(), cancellationToken);
        return trip is null ? NoContent() : Ok(trip);
    }

    /// <summary>Saves one driving event on the signed-in driver's trip in progress (FR-11).</summary>
    /// <response code="201">The saved event (review status New).</response>
    /// <response code="400">Invalid value, the trip is not in progress, or the time is outside the trip.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not a driver.</response>
    /// <response code="404">No trip with this id for the signed-in driver.</response>
    [HttpPost("{id:int}/events")]
    [Authorize(Roles = RoleNames.Driver)]
    [ProducesResponseType<DrivingEventDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DrivingEventDto>> AddEvent(int id, AddDrivingEventRequest request, CancellationToken cancellationToken)
    {
        var drivingEvent = await _tripService.AddEventAsync(User.GetUserId(), id, request, cancellationToken);

        // There is no single-event endpoint; the events are read with the trip details (FR-14).
        return StatusCode(StatusCodes.Status201Created, drivingEvent);
    }

    /// <summary>Ends the signed-in driver's trip in progress with the distance driven (FR-12).</summary>
    /// <remarks>The trip becomes Completed and gets its score (FR-15); the driver's score is recalculated (FR-18).</remarks>
    /// <response code="200">The completed trip with its end time, distance and score.</response>
    /// <response code="400">DistanceKm is missing or invalid, or the trip is not in progress.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not a driver.</response>
    /// <response code="404">No trip with this id for the signed-in driver.</response>
    [HttpPost("{id:int}/end")]
    [Authorize(Roles = RoleNames.Driver)]
    [ProducesResponseType<TripDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TripDto>> End(int id, EndTripRequest request, CancellationToken cancellationToken)
    {
        var trip = await _tripService.EndAsync(User.GetUserId(), id, request, cancellationToken);
        return Ok(trip);
    }

    /// <summary>A driver sees only their own trips (the caller's id); Admins and Safety Managers see all (null).</summary>
    private int? OnlyForDriverId() => User.IsInRole(RoleNames.Driver) ? User.GetUserId() : null;
}
