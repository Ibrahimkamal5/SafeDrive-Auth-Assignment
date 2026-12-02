namespace SafeDrive.Core.Interfaces.External;

/// <summary>
/// Sends one HTML email. The Infra implementation uses SMTP when <c>Smtp:Host</c> is configured and otherwise
/// writes the message as an .eml file to a local folder, so the demo works without a mail server (§6.2, FR-24).
/// </summary>
public interface IEmailSender
{
    Task SendAsync(string to, string subject, string htmlBody, CancellationToken cancellationToken = default);
}
