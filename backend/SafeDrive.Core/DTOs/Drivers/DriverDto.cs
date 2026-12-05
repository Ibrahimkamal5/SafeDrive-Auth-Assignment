using SafeDrive.Core.Entities;

namespace SafeDrive.Core.DTOs.Drivers;

/// <summary>A row of the drivers list (FR-09, docs/API-CONTRACT.md section 3.1).</summary>
/// <param name="CurrentScore">30-day score (FR-16); null when the driver has no trips in the last 30 days.</param>
/// <param name="RiskLevel">Low, Medium, High or "No data" (FR-17).</param>
public sealed record DriverDto(
    int Id,
    string FullName,
    string Email,
    string PhoneNumber,
    string? PhotoUrl,
    string? LicenceNumber,
    DateTime? JoinedAt,
    decimal? CurrentScore,
    string RiskLevel,
    bool IsActive)
{
    /// <summary>Same wording as <see cref="DriverScoreDto"/> for a driver without a score.</summary>
    public const string NoDataLabel = "No data";

    public static DriverDto From(User u) => new(
        u.Id,
        u.FullName,
        u.Email,
        u.PhoneNumber,
        u.PhotoUrl,
        u.LicenceNumber,
        u.JoinedAt,
        u.CurrentScore,
        u.RiskLevel?.ToString() ?? NoDataLabel,
        u.IsActive);
}
