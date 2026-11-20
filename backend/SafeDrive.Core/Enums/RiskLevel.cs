namespace SafeDrive.Core.Enums;

/// <summary>Driver risk level from the 30-day score (FR-17): Low 80+, Medium 60-79, High below 60.
/// A driver with no trips in 30 days has no risk level ("No data"), stored as null.</summary>
public enum RiskLevel
{
    Low,
    Medium,
    High
}
