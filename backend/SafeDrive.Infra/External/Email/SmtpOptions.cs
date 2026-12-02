namespace SafeDrive.Infra.External.Email;

/// <summary>
/// "Smtp" settings. Leave <see cref="Host"/> empty in development: emails are then written as .eml files to
/// <see cref="PickupDirectory"/> (open them with any mail client). Put the real values in User Secrets.
/// </summary>
public sealed class SmtpOptions
{
    public const string SectionName = "Smtp";

    public string? Host { get; set; }

    public int Port { get; set; } = 25;

    public bool EnableSsl { get; set; }

    public string? Username { get; set; }

    public string? Password { get; set; }

    public string From { get; set; } = "no-reply@safedrive.local";

    /// <summary>Folder for .eml files when no host is set. The API makes a relative path absolute at startup.</summary>
    public string PickupDirectory { get; set; } = "App_Data/emails";
}
