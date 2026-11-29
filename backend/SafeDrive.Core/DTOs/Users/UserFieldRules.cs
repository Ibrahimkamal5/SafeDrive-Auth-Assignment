namespace SafeDrive.Core.DTOs.Users;

/// <summary>Validation rules shared by the user DTOs.</summary>
public static class UserFieldRules
{
    public const string PhonePattern = @"^\+?[0-9][0-9 \-]{6,18}$";
    public const string PhoneMessage = "Phone number must contain 7-20 digits, optionally starting with +.";
}
