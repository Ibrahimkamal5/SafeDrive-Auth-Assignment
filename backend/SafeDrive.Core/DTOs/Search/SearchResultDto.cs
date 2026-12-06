using SafeDrive.Core.Enums;

namespace SafeDrive.Core.DTOs.Search;

/// <summary>Grouped results of the top-bar search (#81). Each group holds at most <see cref="MaxPerGroup"/> matches.</summary>
public sealed record SearchResultDto(
    IReadOnlyList<SearchDriverHit> Drivers,
    IReadOnlyList<SearchTripHit> Trips,
    IReadOnlyList<SearchVehicleHit> Vehicles)
{
    public const int MaxPerGroup = 5;
    public const int MinLength = 2;
    public const int MaxLength = 100;

    public static SearchResultDto Empty { get; } = new([], [], []);
}

/// <summary>A driver whose name, e-mail or licence number matches.</summary>
public sealed record SearchDriverHit(int Id, string FullName, string Email, string? LicenceNumber, RiskLevel? RiskLevel);

/// <summary>A trip whose id, driver name or vehicle plate matches.</summary>
public sealed record SearchTripHit(
    int Id,
    string DriverName,
    string PlateNumber,
    DateTime StartedAt,
    TripStatus Status,
    decimal? Score);

/// <summary>A vehicle whose plate number or model matches.</summary>
public sealed record SearchVehicleHit(int Id, string PlateNumber, string Model, VehicleType Type);
