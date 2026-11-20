namespace SafeDrive.Core.Enums;

/// <summary>Lifecycle of a trip (brief §3.3). A driver can have only one trip InProgress.</summary>
public enum TripStatus
{
    InProgress,
    Completed
}
