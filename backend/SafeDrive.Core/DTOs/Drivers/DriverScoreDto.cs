namespace SafeDrive.Core.DTOs.Drivers;

/// <summary>Result of recalculating one driver's 30-day score (FR-16) and risk level (FR-17).</summary>
/// <param name="Score">Null means "No data" (no completed trips in the last 30 days).</param>
/// <param name="RiskLevel">Low, Medium, High or "No data".</param>
/// <param name="TripsCounted">Completed trips of the last 30 days used in the score.</param>
/// <param name="BecameHighRisk">True when the driver was not High before and is High now (for the nightly job, FR-24).</param>
public sealed record DriverScoreDto(int DriverId, decimal? Score, string RiskLevel, int TripsCounted, bool BecameHighRisk);