using SafeDrive.Core.Enums;
using SafeDrive.Core.Services;

namespace SafeDrive.Tests.Scoring;

/// <summary>FR-17: Low 80 and above, Medium 60 to below 80, High below 60, no score = no level.</summary>
public class RiskLevelClassifierTests
{
    [Theory]
    [InlineData(100, RiskLevel.Low)]
    [InlineData(80, RiskLevel.Low)]
    [InlineData(79.99, RiskLevel.Medium)]
    [InlineData(60, RiskLevel.Medium)]
    [InlineData(59.99, RiskLevel.High)]
    [InlineData(0, RiskLevel.High)]
    public void Score_maps_to_its_risk_level(double score, RiskLevel expected)
    {
        Assert.Equal(expected, RiskLevelClassifier.Classify((decimal)score));
    }

    [Fact]
    public void No_score_has_no_risk_level()
    {
        Assert.Null(RiskLevelClassifier.Classify(null));
    }
}
