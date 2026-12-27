using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Common;

/// <summary>
/// Readable names of the driving event types, the same as the pages show: "Harsh braking", not "HarshBraking".
/// Used in notification texts, the weekly e-mail and the Excel and PDF reports.
/// </summary>
public static class EventLabels
{
    public static string Of(DrivingEventType type) => type switch
    {
        DrivingEventType.Speeding => "Speeding",
        DrivingEventType.HarshBraking => "Harsh braking",
        DrivingEventType.HarshAcceleration => "Harsh acceleration",
        DrivingEventType.SharpTurn => "Sharp turn",
        DrivingEventType.PhoneUse => "Phone use",
        _ => type.ToString()
    };

    /// <summary>Inside a sentence: "a high-severity phone use event".</summary>
    public static string InSentence(DrivingEventType type) => Of(type).ToLowerInvariant();
}
