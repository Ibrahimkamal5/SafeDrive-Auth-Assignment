namespace SafeDrive.Core.DTOs.Drivers;

/// <summary>One day of a driver's score history (FR-18): the last score calculated on that UTC day.</summary>
public sealed record ScoreHistoryPointDto(DateOnly Date, decimal Score);
