using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Vehicles;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Controllers;

/// <summary>Vehicles CRUD and vehicle photo (FR-07). Admin only.</summary>
[ApiController]
[Route("api/vehicles")]
[Authorize(Roles = RoleNames.Admin)]
[Produces("application/json")]
public sealed class VehiclesController : ControllerBase
{
    private static readonly string[] AllowedExtensions = { ".jpg", ".jpeg", ".png", ".webp" };
    private const long MaxPhotoBytes = 2 * 1024 * 1024;
    private const string PhotoUrlPrefix = "/uploads/vehicles/";

    private readonly IVehicleService _vehicleService;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<VehiclesController> _logger;

    public VehiclesController(IVehicleService vehicleService, IWebHostEnvironment env, ILogger<VehiclesController> logger)
    {
        _vehicleService = vehicleService;
        _env = env;
        _logger = logger;
    }

    /// <summary>All vehicles ordered by plate number.</summary>
    /// <response code="200">The vehicles.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is not an Admin.</response>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<VehicleDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<VehicleDto>>> GetAll(CancellationToken cancellationToken) =>
        Ok(await _vehicleService.GetAllAsync(cancellationToken));

    /// <summary>One vehicle.</summary>
    /// <response code="200">The vehicle.</response>
    /// <response code="404">No vehicle with this id.</response>
    [HttpGet("{id:int}", Name = "GetVehicleById")]
    [ProducesResponseType<VehicleDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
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
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var result = await _vehicleService.DeleteAsync(id, cancellationToken);
        if (!result.Succeeded) return ToError(result.Error);

        DeletePhotoFile(result.Vehicle?.PhotoUrl);
        return NoContent();
    }

    /// <summary>Uploads or replaces the vehicle photo (jpg, jpeg, png or webp, max 2 MB). The old photo file is removed.</summary>
    /// <response code="200">The vehicle with its new <c>photoUrl</c>.</response>
    /// <response code="400">No file, file too large, or not a jpg / png / webp image.</response>
    /// <response code="404">No vehicle with this id.</response>
    [HttpPost("{id:int}/photo")]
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

        if (file is null || file.Length == 0)
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "No file uploaded.");

        if (file.Length > MaxPhotoBytes)
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "File is too large (max 2MB).");

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(extension))
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "Only jpg, jpeg, png and webp files are allowed.");

        // The extension is chosen by the client, so also check the file really starts like an image.
        if (!await HasImageSignatureAsync(file, cancellationToken))
            return Problem(statusCode: StatusCodes.Status400BadRequest, title: "The file is not a valid jpg, png or webp image.");

        var folder = Path.Combine(WebRoot, "uploads", "vehicles");
        Directory.CreateDirectory(folder);

        // Random name: we never trust the name the client sent.
        var fileName = $"{Guid.NewGuid()}{extension}";
        await using (var stream = System.IO.File.Create(Path.Combine(folder, fileName)))
        {
            await file.CopyToAsync(stream, cancellationToken);
        }

        var newUrl = PhotoUrlPrefix + fileName;
        var result = await _vehicleService.SetPhotoAsync(id, newUrl, cancellationToken);
        if (!result.Succeeded)
        {
            DeletePhotoFile(newUrl);   // the vehicle was deleted meanwhile: do not leave the file behind
            return ToError(result.Error);
        }

        DeletePhotoFile(existing.PhotoUrl);
        return Ok(result.Vehicle);
    }

    private string WebRoot => _env.WebRootPath ?? Path.Combine(_env.ContentRootPath, "wwwroot");

    private static async Task<bool> HasImageSignatureAsync(IFormFile file, CancellationToken cancellationToken)
    {
        var header = new byte[12];
        await using var stream = file.OpenReadStream();
        var read = await stream.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, cancellationToken);
        if (read < 4) return false;

        var isJpeg = header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF;
        var isPng = header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47;
        var isWebp = read >= 12
                     && header[0] == (byte)'R' && header[1] == (byte)'I' && header[2] == (byte)'F' && header[3] == (byte)'F'
                     && header[8] == (byte)'W' && header[9] == (byte)'E' && header[10] == (byte)'B' && header[11] == (byte)'P';
        return isJpeg || isPng || isWebp;
    }

    /// <summary>Removes a photo file this controller saved. Anything outside /uploads/vehicles/ is ignored.</summary>
    private void DeletePhotoFile(string? photoUrl)
    {
        if (string.IsNullOrEmpty(photoUrl) || !photoUrl.StartsWith(PhotoUrlPrefix, StringComparison.Ordinal)) return;

        var path = Path.Combine(WebRoot, "uploads", "vehicles", Path.GetFileName(photoUrl));
        try
        {
            if (System.IO.File.Exists(path)) System.IO.File.Delete(path);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            // A leftover file is not worth failing the request for.
            _logger.LogWarning(ex, "Could not delete vehicle photo {Path}", path);
        }
    }

    private ObjectResult ToError(VehicleError error) => error switch
    {
        VehicleError.NotFound => Problem(statusCode: StatusCodes.Status404NotFound, title: "Vehicle not found."),
        VehicleError.DuplicatePlate => Problem(statusCode: StatusCodes.Status409Conflict, title: "A vehicle with this plate number already exists."),
        VehicleError.HasTrips => Problem(statusCode: StatusCodes.Status409Conflict, title: "Cannot delete a vehicle that has trips."),
        _ => Problem(statusCode: StatusCodes.Status500InternalServerError)
    };
}
