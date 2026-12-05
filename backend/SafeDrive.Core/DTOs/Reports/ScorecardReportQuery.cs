using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.Reports;

/// <summary>Query of <c>GET /api/reports/scorecard</c> (FR-28).</summary>
public sealed class ScorecardReportQuery
{
    /// <summary>First day included (UTC). Defaults to 30 days before <see cref="To"/>.</summary>
    public DateOnly? From { get; set; }

    /// <summary>Last day included (UTC). Defaults to today.</summary>
    public DateOnly? To { get; set; }

    /// <summary>One driver; empty means every active driver. A driver always gets their own scorecard.</summary>
    [Range(1, int.MaxValue)]
    public int? DriverId { get; set; }

    /// <summary><c>xlsx</c> or <c>pdf</c>.</summary>
    [Required]
    [AllowedValues("xlsx", "pdf", ErrorMessage = "Format must be xlsx or pdf.")]
    public string Format { get; set; } = string.Empty;
}
