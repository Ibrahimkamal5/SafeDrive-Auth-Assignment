using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Services;

/// <summary>
/// Risk level from the driver score (FR-17): Low 80 and above, Medium 60 up to (not including) 80,
/// High below 60. No score ("No data") means no risk level.
/// Decimal scores need "below 80", not "79", otherwise 79.5 would fall in a gap.
/// </summary>
public static class RiskLevelClassifier
{
    public const decimal LowFrom = 80m;
    public const decimal MediumFrom = 60m;

    public static RiskLevel? Classify(decimal? score)
    {
        if (score is null) return null;
        if (score >= LowFrom) return RiskLevel.Low;
        if (score >= MediumFrom) return RiskLevel.Medium;
        return RiskLevel.High;
    }
}