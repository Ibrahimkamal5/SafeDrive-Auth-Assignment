namespace SafeDrive.Core.DTOs.Notifications;

public sealed record NotificationDispatchResult(
    int NotificationsCreated,
    int EmailsSent,
    int EmailsFailed);
