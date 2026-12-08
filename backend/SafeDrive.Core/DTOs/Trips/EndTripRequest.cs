using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Trips;

/// <summary>Body of <c>POST /api/trips/{id}/end</c> (FR-12): how far the driver drove.</summary>
public sealed class EndTripRequest
{
    /// <summary>Upper limit of the distance: the DistanceKm column is numeric(8,2), and no real trip is longer.</summary>
    public const double MaxDistanceKm = 10000;

    /// <summary>
    /// Nullable with [Required] so a missing value is a 400 and not a silent 0. 0 is allowed (a trip that was
    /// started and ended without moving); the driver score then gives it no weight (FR-16).
    /// </summary>
    [Required(ErrorMessage = "DistanceKm is required.")]
    [Range(0, MaxDistanceKm, ErrorMessage = "DistanceKm must be between 0 and 10000.")]
    public decimal? DistanceKm { get; set; }
}
