using System.Net;
using System.Net.Mail;
using System.Net.Mime;
using System.Text;
using Microsoft.Extensions.Options;
using SafeDrive.Core.Interfaces.External;

namespace SafeDrive.Infra.External.Email;

/// <summary>SMTP email sender; writes .eml files to a folder when no SMTP host is configured (see <see cref="SmtpOptions"/>).</summary>
public sealed class SmtpEmailSender : IEmailSender
{
    private readonly SmtpOptions _options;

    public SmtpEmailSender(IOptions<SmtpOptions> options)
    {
        _options = options.Value;
    }

    public async Task SendAsync(string to, string subject, string htmlBody, CancellationToken cancellationToken = default)
    {
        using var message = new MailMessage(_options.From, to, subject, htmlBody)
        {
            IsBodyHtml = true,
            BodyEncoding = Encoding.UTF8,            // driver names may be in Arabic
            SubjectEncoding = Encoding.UTF8,
            BodyTransferEncoding = TransferEncoding.QuotedPrintable
        };
        using var client = CreateClient();
        await client.SendMailAsync(message, cancellationToken);
    }

    private SmtpClient CreateClient()
    {
        if (string.IsNullOrWhiteSpace(_options.Host))
        {
            Directory.CreateDirectory(_options.PickupDirectory);
            return new SmtpClient
            {
                DeliveryMethod = SmtpDeliveryMethod.SpecifiedPickupDirectory,
                PickupDirectoryLocation = _options.PickupDirectory
            };
        }

        return new SmtpClient(_options.Host, _options.Port)
        {
            EnableSsl = _options.EnableSsl,
            Credentials = string.IsNullOrWhiteSpace(_options.Username)
                ? null
                : new NetworkCredential(_options.Username, _options.Password)
        };
    }
}
