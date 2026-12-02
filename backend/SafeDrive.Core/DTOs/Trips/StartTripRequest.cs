using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Trips;

/// <summary>Body of <c>POST /api/trips</c> (FR-10): the vehicle the driver picked.</summary>
public sealed class StartTripRequest
{
    /// <summary>Nullable with [Required] so a missing value is a 400 and not a silent 0.</summary>
    [Required(ErrorMessage = "VehicleId is required.")]
    [Range(1, int.MaxValue, ErrorMessage = "VehicleId must be a valid vehicle id.")]
    public int? VehicleId { get; set; }
}
