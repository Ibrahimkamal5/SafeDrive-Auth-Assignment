namespace SafeDrive.Core.DTOs.Drivers;

/// <summary>One completed trip's contribution to a driver's score (FR-16).</summary>
public readonly record struct TripScoreSample(decimal Score, decimal DistanceKm);
