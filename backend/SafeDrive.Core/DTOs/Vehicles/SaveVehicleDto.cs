using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Vehicles;

/// <summary>Body of <c>POST /api/vehicles</c> and <c>PUT /api/vehicles/{id}</c> (full update). All fields are required.</summary>
public sealed class SaveVehicleDto
{
    public const int MinYear = 1980;
    public const int MaxYear = 2100;

    /// <summary>Stored trimmed and in upper case, so "abc-123 " and "ABC-123" are the same plate.</summary>
    [Required(ErrorMessage = "Plate number is required.")]
    [StringLength(20, MinimumLength = 2, ErrorMessage = "Plate number must be between 2 and 20 characters.")]
    [RegularExpression(@"^\s*[A-Za-z0-9][A-Za-z0-9\- ]*\s*$",
        ErrorMessage = "Plate number can contain only letters, digits, spaces and hyphens.")]
    public string PlateNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "Model is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Model must be between 2 and 100 characters.")]
    public string Model { get; set; } = string.Empty;

    /// <summary>Van, Truck or Car.</summary>
    [Required]
    [AllowedValues("Van", "Truck", "Car", ErrorMessage = "Type must be Van, Truck or Car.")]
    public string Type { get; set; } = string.Empty;

    [Required]
    [Range(MinYear, MaxYear, ErrorMessage = "Year must be between 1980 and 2100.")]
    public short? Year { get; set; }
}
