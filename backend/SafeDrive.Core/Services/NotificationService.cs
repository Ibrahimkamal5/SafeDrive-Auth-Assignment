
using System.Net;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Notifications;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;
using Microsoft.Extensions.Logging;

namespace SafeDrive.Core.Services;

public sealed class NotificationService : INotificationService
{
    private readonly INotificationRepository _repository;
    private readonly IEmailSender _emailSender;
    private readonly INotificationPublisher _publisher;
    private readonly ILogger<NotificationService> _logger;

    public NotificationService(
        INotificationRepository repository,
        IEmailSender emailSender,
        INotificationPublisher publisher,
        ILogger<NotificationService> logger)
    {
        _repository = repository;
        _emailSender = emailSender;
        _publisher = publisher;
        _logger = logger;
    }

    public async Task<PagedResult<NotificationDto>> GetForUserAsync(
        int userId,
        NotificationQuery query,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
        {
            throw new BadRequestException("Invalid user id.");
        }

        if (query.Page < 1)
        {
            throw new BadRequestException("Page must be 1 or more.");
        }

        if (query.PageSize < 1 || query.PageSize > PagedQuery.MaxPageSize)
        {
            throw new BadRequestException(
                "PageSize must be between 1 and 100.");
        }

        var result = await _repository.GetForUserAsync(
            userId,
            query,
            cancellationToken);

        return result.Map(NotificationDto.From);
    }

    public Task<int> GetUnreadCountAsync(
        int userId,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
        {
            throw new BadRequestException("Invalid user id.");
        }

        return _repository.GetUnreadCountAsync(
            userId,
            cancellationToken);
    }

    public async Task MarkAsReadAsync(
        int notificationId,
        int userId,
        CancellationToken cancellationToken = default)
    {
        if (notificationId <= 0 || userId <= 0)
        {
            throw new NotFoundException("Notification not found.");
        }

        var notification = await _repository.GetByIdForUserAsync(
            notificationId,
            userId,
            cancellationToken);

        if (notification is null)
        {
            throw new NotFoundException("Notification not found.");
        }

        if (notification.IsRead)
        {
            return;
        }

        notification.IsRead = true;

        await _repository.SaveChangesAsync(cancellationToken);
    }

    public Task MarkAllAsReadAsync(
        int userId,
        CancellationToken cancellationToken = default)
    {
        if (userId <= 0)
        {
            throw new BadRequestException("Invalid user id.");
        }

        return _repository.MarkAllAsReadAsync(
            userId,
            cancellationToken);
    }

    // Sends an in-app notification and email to one user.
    public async Task NotifyAsync(
        int userId,
        string title,
        string message,
        string? link,
        CancellationToken cancellationToken = default)
    {
        ValidateNotification(title, message, link);

        if (userId <= 0)
        {
            throw new BadRequestException("Invalid user id.");
        }

        var user = await _repository.GetUserByIdAsync(
            userId,
            cancellationToken);

        if (user is null || !user.IsActive)
        {
            _logger.LogWarning(
                "Notification skipped because user {UserId} does not exist or is inactive.",
                userId);

            return;
        }

        var notification = new Notification
        {
            UserId = user.Id,
            Title = title.Trim(),
            Message = message.Trim(),
            Link = NormalizeLink(link),
            IsRead = false,
            CreatedAt = DateTime.UtcNow
        };

        await _repository.AddAsync(
            notification,
            cancellationToken);

        // Persist the in-app notification before attempting the live push and the email.
        await _repository.SaveChangesAsync(cancellationToken);

        await TryPublishAsync(notification, cancellationToken);

        await TrySendEmailAsync(
            user.Email,
            title.Trim(),
            message.Trim(),
            link,
            cancellationToken);
    }

    // Sends an in-app notification and email to every active user in a role.
    public async Task<NotificationDispatchResult> NotifyRoleAsync(
        string role,
        string title,
        string message,
        string? link,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(role))
        {
            throw new BadRequestException("Role is required.");
        }

        ValidateNotification(title, message, link);

        var users = await _repository.GetActiveUsersInRoleAsync(
            role,
            cancellationToken);

        if (users.Count == 0)
        {
            _logger.LogInformation(
                "No active users found for notification role {Role}.",
                role);

            return new NotificationDispatchResult(0, 0, 0);
        }

        var now = DateTime.UtcNow;

        var notifications = users.Select(user => new Notification
        {
            UserId = user.Id,
            Title = title.Trim(),
            Message = message.Trim(),
            Link = NormalizeLink(link),
            IsRead = false,
            CreatedAt = now
        }).ToList();

        // Save all in-app notifications first.
        await _repository.AddRangeAsync(
            notifications,
            cancellationToken);

        await _repository.SaveChangesAsync(cancellationToken);

        foreach (var notification in notifications)
        {
            await TryPublishAsync(notification, cancellationToken);
        }

        var emailsSent = 0;
        var emailsFailed = 0;

        // Email failures must not undo the saved notifications.
        foreach (var user in users)
        {
            var sent = await TrySendEmailAsync(
                user.Email,
                title.Trim(),
                message.Trim(),
                link,
                cancellationToken);

            if (sent)
            {
                emailsSent++;
            }
            else
            {
                emailsFailed++;
            }
        }

        return new NotificationDispatchResult(
            notifications.Count,
            emailsSent,
            emailsFailed);
    }

    // Pushes the saved notification to the user's open tabs (#81). A failed push is logged and never undoes the save.
    private async Task TryPublishAsync(Notification notification, CancellationToken cancellationToken)
    {
        try
        {
            await _publisher.PublishAsync(notification.UserId, NotificationDto.From(notification), cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Live push of notification {NotificationId} failed.", notification.Id);
        }
    }

    private async Task<bool> TrySendEmailAsync(
        string email,
        string title,
        string message,
        string? link,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            _logger.LogWarning(
                "Email notification skipped because recipient email is empty.");

            return false;
        }

        var safeTitle = WebUtility.HtmlEncode(title);
        var safeMessage = WebUtility.HtmlEncode(message);

        var safeLink = string.IsNullOrWhiteSpace(link)
            ? null
            : WebUtility.HtmlEncode(link);

        var htmlBody = $"""
            <html>
            <body>
                <h2>{safeTitle}</h2>
                <p>{safeMessage}</p>
                {(safeLink is null ? string.Empty : $"<p><a href=\"{safeLink}\">Open SafeDrive</a></p>")}
                <hr />
                <p>SafeDrive</p>
            </body>
            </html>
            """;

        try
        {
            await _emailSender.SendAsync(
                email,
                $"SafeDrive: {title}",
                htmlBody,
                cancellationToken);

            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(
                ex,
                "Failed to send notification email to {Email}. The in-app notification was saved.",
                email);

            return false;
        }
    }

    private static void ValidateNotification(
        string title,
        string message,
        string? link)
    {
        if (string.IsNullOrWhiteSpace(title) ||
            title.Trim().Length > 150)
        {
            throw new BadRequestException(
                "Notification title is required and must not exceed 150 characters.");
        }

        if (string.IsNullOrWhiteSpace(message) ||
            message.Trim().Length > 1000)
        {
            throw new BadRequestException(
                "Notification message is required and must not exceed 1000 characters.");
        }

        if (link?.Length > 500)
        {
            throw new BadRequestException(
                "Notification link must not exceed 500 characters.");
        }
    }

    private static string? NormalizeLink(string? link)
    {
        return string.IsNullOrWhiteSpace(link)
            ? null
            : link.Trim();
    }
}
