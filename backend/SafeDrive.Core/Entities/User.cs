using SafeDrive.Core.Enums;

namespace SafeDrive.Core.Entities;

/// <summary>
/// Every account (Admin, SafetyManager, Driver) lives in one table, told apart by <see cref="RoleId"/>.
/// Driver-only fields (licence, join date, score, risk level) are null for the other roles.
/// </summary>
public class User
{
    public int Id { get; set; }

    public int RoleId { get; set; }
    public Role Role { get; set; } = null!;

    public string FullName { get; set; } = string.Empty;

    /// <summary>Unique, stored lower-case by the service layer.</summary>
    public string Email { get; set; } = string.Empty;

    /// <summary>Hash of the password, never the plain text.</summary>
    public string PasswordHash { get; set; } = string.Empty;

    /// <summary>SHA-256 hash of the single-use password-reset token, when one is pending.</summary>
    public string? PasswordResetTokenHash { get; set; }

    public DateTime? PasswordResetExpiresAt { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public string? PhotoUrl { get; set; }

    // ---- Driver only ----
    public string? LicenceNumber { get; set; }
    public DateTime? JoinedAt { get; set; }

    /// <summary>30-day score (FR-16). Null means "No data".</summary>
    public decimal? CurrentScore { get; set; }

    /// <summary>Risk level from <see cref="CurrentScore"/> (FR-17). Null means "No data".</summary>
    public RiskLevel? RiskLevel { get; set; }

    // ---- Account state ----
    public bool IsActive { get; set; } = true;

    /// <summary>True until the user replaces the temporary password from the Admin (FR-01).</summary>
    public bool MustChangePassword { get; set; } = true;

    /// <summary>Consecutive wrong passwords since the last successful login or unlock (FR-02).</summary>
    public int FailedLoginCount { get; set; }

    /// <summary>When the account was locked after too many failed logins; null when it is not locked (FR-02).</summary>
    public DateTime? LockedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // ---- Navigation ----
    public ICollection<Trip> Trips { get; set; } = new List<Trip>();
    public ICollection<CoachingSession> CoachingSessionsAsDriver { get; set; } = new List<CoachingSession>();
    public ICollection<CoachingSession> CoachingSessionsAsManager { get; set; } = new List<CoachingSession>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
    public ICollection<DriverScoreHistory> ScoreHistory { get; set; } = new List<DriverScoreHistory>();
}
