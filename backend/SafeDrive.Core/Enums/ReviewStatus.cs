namespace SafeDrive.Core.Enums;

/// <summary>Review / dispute lifecycle of a driving event (brief §5.1). Accepted and Dismissed are final.</summary>
public enum ReviewStatus
{
    New,
    Reviewed,
    Disputed,
    Accepted,
    Dismissed
}
