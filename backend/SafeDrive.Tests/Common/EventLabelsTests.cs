using SafeDrive.Core.Common;
using SafeDrive.Core.Enums;

namespace SafeDrive.Tests.Common;

/// <summary>Notification and e-mail texts use the same readable event names as the pages.</summary>
public class EventLabelsTests
{
    [Theory]
    [InlineData(DrivingEventType.Speeding, "Speeding")]
    [InlineData(DrivingEventType.HarshBraking, "Harsh braking")]
    [InlineData(DrivingEventType.HarshAcceleration, "Harsh acceleration")]
    [InlineData(DrivingEventType.SharpTurn, "Sharp turn")]
    [InlineData(DrivingEventType.PhoneUse, "Phone use")]
    public void Each_type_has_a_readable_name(DrivingEventType type, string expected)
    {
        Assert.Equal(expected, EventLabels.Of(type));
        Assert.Equal(expected.ToLowerInvariant(), EventLabels.InSentence(type));
    }

    [Fact]
    public void A_new_type_cannot_be_added_without_a_name()
    {
        foreach (var type in Enum.GetValues<DrivingEventType>())
        {
            Assert.DoesNotMatch("[a-z][A-Z]", EventLabels.Of(type));   // no "PhoneUse"-style names
        }
    }
}
