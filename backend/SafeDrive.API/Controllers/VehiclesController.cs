using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Services;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Vehicles;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Vehicles CRUD and vehicle photo (FR-07). Every signed-in user can read the vehicles (FR-09: a driver
/// picks one to start a trip, staff filter trips by vehicle); only an Admin can change them.
/// </summary>
[ApiController]
[Route("api/vehicles")]
[Authorize]
[Produces("application/json")]
public sealed class VehiclesController : ControllerBase
{
    private readonly IVehicleService _vehicleService;
    private readonly IPhotoStorage _photos;

    public VehiclesController(IVehicleService vehicleService, IPhotoStorage photos)
    {
        _vehicleService = vehicleService;
        _photos = photos;
    }

    /// <summary>One page of vehicles: search by plate or model, filter by type, sort (FR-09).</summary>
    /// <response code="200">The page of vehicles.</response>
    /// <response code="400">Invalid paging, filter or sort value.</response>
    /// <response code="401">Missing or invalid token.</response>
    [HttpGet]
    [ProducesResponseType<PagedResult<VehicleDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PagedResult<VehicleDto>>> Search([FromQuery] VehicleQuery query, CancellationToken cancellationToken) =>
        Ok(await _vehicleService.SearchAsync(query, cancellationToken));

    /// <summary>One vehicle.</summary>
    /// <response code="200">The vehicle.</response>
    /// <response code="404">No vehicle with this id.</response>
    [HttpGet("{id:int}", Name = "GetVehicleById")]
    [ProducesResponseType<VehicleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<VehicleDto>> GetById(int id, CancellationToken cancellationToken)
    {
        var vehicle = await _vehicleService.GetByIdAsync(id, cancellationToken);
        return vehicle is null ? ToError(VehicleError.NotFound) : Ok(vehicle);
    }

    /// <summary>Creates a vehicle. The plate number is stored trimmed and in upper case.</summary>
    /// <response code="201">The new vehicle; the Location header points to it.</response>
    /// <response code="400">Missing or invalid field (type must be Van, Truck or Car; year 1980 - 2100).</response>
    /// <response code="409">Another vehicle already has this plate number.</response>
    [HttpPost]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType<VehicleDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<VehicleDto>> Create(SaveVehicleDto request, CancellationToken cancellationToken)
    {
        var result = await _vehicleService.CreateAsync(request, cancellationToken);
        if (!result.Succeeded) return ToError(result.Error);

        return CreatedAtRoute("GetVehicleById", new { id = result.Vehicle!.Id }, result.Vehicle);
    }

    /// <summary>Updates a vehicle (full update: send every field).</summary>
    /// <response code="200">The updated vehicle.</response>
    /// <response code="400">Missing or invalid field.</response>
    /// <response code="404">No vehicle with this id.</response>
    /// <response code="409">Another vehicle already has this plate number.</response>
    [HttpPut("{id:int}")]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType<VehicleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<VehicleDto>> Update(int id, SaveVehicleDto request, CancellationToken cancellationToken)
    {
        var result = await _vehicleService.UpdateAsync(id, request, cancellationToken);
        return result.Succeeded ? Ok(result.Vehicle) : ToError(result.Error);
    }

    /// <summary>Deletes a vehicle that has no trips, together with its photo file.</summary>
    /// <response code="204">Deleted.</response>
    /// <response code="404">No vehicle with this id.</response>
    /// <response code="409">The vehicle has trips; they keep it for history and reports.</response>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var result = await _vehicleService.DeleteAsync(id, cancellationToken);
        if (!result.Succeeded) return ToError(result.Error);

        _photos.Delete(result.Vehicle?.PhotoUrl);
        return NoContent();
    }

    /// <summary>Uploads or replaces the vehicle photo (jpg, jpeg, png or webp, max 2 MB). The old photo file is removed.</summary>
    /// <response code="200">The vehicle with its new <c>photoUrl</c>.</response>
    /// <response code="400">No file, file too large, or not a jpg / png / webp image.</response>
    /// <response code="404">No vehicle with this id.</response>
    [HttpPost("{id:int}/photo")]
    [Authorize(Roles = RoleNames.Admin)]
    [Consumes("multipart/form-data")]
    [ProducesResponseType<VehicleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<VehicleDto>> UploadPhoto(int id, IFormFile file, CancellationToken cancellationToken)
    {
        // Check the vehicle first so we never save a file for a vehicle that does not exist.
        var existing = await _vehicleService.GetByIdAsync(id, cancellationToken);
        if (existing is null)
            return ToError(VehicleError.NotFound);

        var invalid = await _photos.ValidateAsync(file, cancellationToken);
        if (invalid is not null)
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Bad request", detail: invalid);

        var newUrl = await _photos.SaveAsync(file, IPhotoStorage.Vehicles, cancellationToken);
        var result = await _vehicleService.SetPhotoAsync(id, newUrl, cancellationToken);
        if (!result.Succeeded)
        {
            _photos.Delete(newUrl);   // the vehicle was deleted meanwhile: do not leave the file behind
            return ToError(result.Error);
        }

        _photos.Delete(existing.PhotoUrl);
        return Ok(result.Vehicle);
    }

    // Same shape as GlobalExceptionHandler: a short title for the status, the message in detail.
    private ObjectResult ToError(VehicleError error) => error switch
    {
        VehicleError.NotFound => Problem(statusCode: StatusCodes.Status404NotFound, title: "Not found", detail: "Vehicle not found."),
        VehicleError.DuplicatePlate => Problem(statusCode: StatusCodes.Status409Conflict, title: "Conflict", detail: "A vehicle with this plate number already exists."),
        VehicleError.HasTrips => Problem(statusCode: StatusCodes.Status409Conflict, title: "Conflict", detail: "Cannot delete a vehicle that has trips."),
        _ => Problem(statusCode: StatusCodes.Status500InternalServerError, title: "Server error", detail: "An unexpected error occurred.")
    };
}
