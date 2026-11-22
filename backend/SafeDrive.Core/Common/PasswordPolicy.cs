namespace SafeDrive.Core.Common;

/// <summary>
/// One password rule for the whole system, used by the temporary password (FR-01)
/// and by the password the user chooses at first login.
/// </summary>
public static class PasswordPolicy
{
    public const int MinLength = 8;
    public const int MaxLength = 100;

    /// <summary>At least 8 characters with an upper-case letter, a lower-case letter and a digit.</summary>
    public const string Pattern = @"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$";

    public const string ErrorMessage =
        "Password must be 8-100 characters and contain an upper-case letter, a lower-case letter and a digit.";
}
