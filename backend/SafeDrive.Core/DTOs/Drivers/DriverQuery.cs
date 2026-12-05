using System.ComponentModel.DataAnnotations;
using SafeDrive.Core.Common;

namespace SafeDrive.Core.DTOs.Drivers;

/// <summary>Query string of <c>GET /api/drivers</c> (FR-09).</summary>
public sealed class DriverQuery : PagedQuery
{
    /// <summary>The <see cref="RiskLevel"/> value for drivers without a score in the last 30 days.</summary>
    public const string NoData = "NoData";

    /// <summary>Matches full name, e-mail or licence number (case-insensitive, contains).</summary>
    [MaxLength(100)]
    public string? Search { get; set; }

    /// <summary>Low, Medium, High or NoData (no trips in the last 30 days).</summary>
    [OneOf("Low", "Medium", "High", NoData, ErrorMessage = "RiskLevel must be Low, Medium, High or NoData.")]
    public string? RiskLevel { get; set; }

    /// <summary>name (default) or score. Drivers with no score are always listed last.</summary>
    [OneOf("name", "score", ErrorMessage = "SortBy must be name or score.")]
    public string? SortBy { get; set; }

    /// <summary>asc (default) or desc.</summary>
    [OneOf("asc", "desc", ErrorMessage = "SortDirection must be asc or desc.")]
    public string? SortDirection { get; set; }

    /// <summary>A method, not a property, so it does not show up as a query parameter in Swagger.</summary>
    public bool IsDescending() => string.Equals(SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
}
