using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Trips;

/// <summary>
/// Body of <c>POST /api/trips/{id}/events</c> (FR-11): one event reported by the vehicle tracking device
/// (the driving simulator in this project). Value types are nullable with [Required] so a missing value is a
/// 400 and not a silent 0. [AllowedValues] lists null so a missing value gets only the "is required" message.
/// </summary>
public sealed class AddDrivingEventRequest
{
    public const double MaxSpeedKmh = 300;

    [Required(ErrorMessage = "Type is required.")]
    [AllowedValues(null, "Speeding", "HarshBraking", "HarshAcceleration", "SharpTurn", "PhoneUse",
        ErrorMessage = "Type must be Speeding, HarshBraking, HarshAcceleration, SharpTurn or PhoneUse.")]
    public string? Type { get; set; }

    [Required(ErrorMessage = "Severity is required.")]
    [AllowedValues(null, "Low", "Medium", "High", ErrorMessage = "Severity must be Low, Medium or High.")]
    public string? Severity { get; set; }

    [Required(ErrorMessage = "SpeedKmh is required.")]
    [Range(0, MaxSpeedKmh, ErrorMessage = "SpeedKmh must be between 0 and 300.")]
    public decimal? SpeedKmh { get; set; }

    [Required(ErrorMessage = "Latitude is required.")]
    [Range(-90, 90, ErrorMessage = "Latitude must be between -90 and 90.")]
    public decimal? Latitude { get; set; }

    [Required(ErrorMessage = "Longitude is required.")]
    [Range(-180, 180, ErrorMessage = "Longitude must be between -180 and 180.")]
    public decimal? Longitude { get; set; }

    /// <summary>When the event happened, UTC (for example 2026-12-05T10:15:00Z). Must lie within the trip.</summary>
    [Required(ErrorMessage = "OccurredAt is required.")]
    public DateTime? OccurredAt { get; set; }
}
