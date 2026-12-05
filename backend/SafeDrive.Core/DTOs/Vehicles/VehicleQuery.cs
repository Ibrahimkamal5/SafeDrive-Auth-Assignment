using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.Vehicles;

/// <summary>Query string of <c>GET /api/vehicles</c> (FR-09).</summary>
public sealed class VehicleQuery : PagedQuery
{
    /// <summary>Matches plate number or model (case-insensitive, contains).</summary>
    [MaxLength(100)]
    public string? Search { get; set; }

    /// <summary>Van, Truck or Car.</summary>
    [OneOf("Van", "Truck", "Car", ErrorMessage = "Type must be Van, Truck or Car.")]
    public string? Type { get; set; }

    /// <summary>plateNumber (default), model or year.</summary>
    [OneOf("plateNumber", "model", "year", ErrorMessage = "SortBy must be plateNumber, model or year.")]
    public string? SortBy { get; set; }

    /// <summary>asc (default) or desc.</summary>
    [OneOf("asc", "desc", ErrorMessage = "SortDirection must be asc or desc.")]
    public string? SortDirection { get; set; }

    /// <summary>A method, not a property, so it does not show up as a query parameter in Swagger.</summary>
    public bool IsDescending() => string.Equals(SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
}
