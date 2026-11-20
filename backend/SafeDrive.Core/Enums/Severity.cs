namespace SafeDrive.Core.Enums;

/// <summary>Severity of a driving event. Multiplies the penalty points: Low x1, Medium x2, High x3 (FR-15).</summary>
public enum Severity
{
    Low = 1,
    Medium = 2,
    High = 3
}
