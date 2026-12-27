
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.DrivingEvents;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

/// <summary>
/// Driving event review lifecycle (brief §5.1). Every transition is checked here, so the API refuses any change
/// that is not in the table with 400 and a clear message:
/// <code>
/// New               --mark reviewed (staff)------------------&gt; Reviewed
/// New | Reviewed    --dispute (driver, within 7 days)---------&gt; Disputed   notify safety managers
/// Disputed          --accept (staff)--------------------------&gt; Accepted   event stays in the score; notify driver
/// Disputed          --dismiss (staff, note required)----------&gt; Dismissed  removed from the score; recalculate trip now,
///                                                                            driver's 30-day score in a background job (#23)
/// </code>
/// Accepted and Dismissed are final.
/// </summary>
public sealed class DisputeService : IDisputeService
{
    private static readonly TimeSpan DisputeWindow = TimeSpan.FromDays(7);

    private readonly IDrivingEventRepository _events;
    private readonly IScoringService _scoring;
    private readonly IBackgroundJobQueue _jobs;
    private readonly INotificationService _notifications;
    private readonly IAuditLogService _auditLog;

    public DisputeService(
        IDrivingEventRepository events,
        IScoringService scoring,
        IBackgroundJobQueue jobs,
        INotificationService notifications,
        IAuditLogService auditLog)
    {
        _events = events;
        _scoring = scoring;
        _jobs = jobs;
        _notifications = notifications;
        _auditLog = auditLog;
    }

    public async Task<DrivingEventDto> MarkReviewedAsync(
        int eventId,
        int reviewerId,
        CancellationToken cancellationToken = default)
    {
        var drivingEvent = await _events.GetByIdAsync(eventId, cancellationToken)
                           ?? throw new NotFoundException($"Driving event {eventId} was not found.");

        if (drivingEvent.ReviewStatus != ReviewStatus.New)
        {
            throw new BadRequestException(
                $"Only new events can be marked as reviewed. This event is {drivingEvent.ReviewStatus}.");
        }

        drivingEvent.ReviewStatus = ReviewStatus.Reviewed;
        drivingEvent.ReviewedById = reviewerId;
        drivingEvent.ReviewedAt = DateTime.UtcNow;

        await _events.SaveChangesAsync(cancellationToken);

        return DrivingEventDto.From(
            drivingEvent,
            await _events.GetUserFullNameAsync(reviewerId, cancellationToken));
    }

    public async Task<DrivingEventDto> SubmitAsync(
        int eventId,
        int driverId,
        SubmitDisputeRequest request,
        CancellationToken cancellationToken = default)
    {
        var drivingEvent = await _events.GetByIdAsync(eventId, cancellationToken);

        // "Own events only": another driver's event is reported as not found, so its id reveals nothing.
        if (drivingEvent is null || drivingEvent.Trip.DriverId != driverId)
        {
            throw new NotFoundException($"Driving event {eventId} was not found.");
        }

        if (drivingEvent.ReviewStatus is not (ReviewStatus.New or ReviewStatus.Reviewed))
        {
            throw new BadRequestException(drivingEvent.ReviewStatus == ReviewStatus.Disputed
                ? "This event is already disputed."
                : $"This event cannot be disputed: the decision ({drivingEvent.ReviewStatus}) is final.");
        }

        var now = DateTime.UtcNow;

        if (now - drivingEvent.OccurredAt > DisputeWindow)
        {
            throw new BadRequestException("An event can only be disputed within 7 days of when it happened.");
        }

        var reason = request.Reason.Trim();

        if (reason.Length < 5)
        {
            throw new BadRequestException("The dispute reason must be between 5 and 1000 characters.");
        }

        drivingEvent.ReviewStatus = ReviewStatus.Disputed;
        drivingEvent.DisputeReason = reason;
        drivingEvent.DisputedAt = now;

        // Save the dispute first. Notifications are handled by the central notification service.
        await _events.SaveChangesAsync(cancellationToken);

        await _notifications.NotifyRoleAsync(
            RoleNames.SafetyManager,
            "New dispute to review",
            $"A driver disputed a {Describe(drivingEvent)} event on trip #{drivingEvent.TripId}: \"{Shorten(reason, 300)}\"",
            $"/events/{drivingEvent.Id}",
            cancellationToken);

        return DrivingEventDto.From(drivingEvent);
    }

    public async Task<DrivingEventDto> AcceptAsync(
        int eventId,
        int reviewerId,
        CancellationToken cancellationToken = default)
    {
        var drivingEvent = await GetDisputedEventAsync(
            eventId,
            withTripEvents: false,
            cancellationToken);

        var now = DateTime.UtcNow;

        drivingEvent.ReviewStatus = ReviewStatus.Accepted;
        drivingEvent.ReviewedById = reviewerId;
        drivingEvent.ReviewedAt = now;

        RecordDecision(AuditActions.DisputeAccepted, drivingEvent, reviewerId, note: null);

        // Accepting the event means the dispute is rejected:
        // the event stays in the score, nothing to recalculate.
        await _events.SaveChangesAsync(cancellationToken);

        await _notifications.NotifyAsync(
            drivingEvent.Trip.DriverId,
            "Dispute reviewed: event confirmed",
            $"Your dispute of the {Describe(drivingEvent)} event on trip #{drivingEvent.TripId} was reviewed. " +
            "The event is confirmed and stays in your score.",
            $"/events/{drivingEvent.Id}",
            cancellationToken);

        return DrivingEventDto.From(
            drivingEvent,
            await _events.GetUserFullNameAsync(reviewerId, cancellationToken));
    }

    public async Task<DrivingEventDto> DismissAsync(
        int eventId,
        int reviewerId,
        ReviewDisputeRequest request,
        CancellationToken cancellationToken = default)
    {
        var note = request.Note.Trim();

        if (note.Length < 5)
        {
            throw new BadRequestException("A note of 5 to 1000 characters is required to dismiss an event.");
        }

        var drivingEvent = await GetDisputedEventAsync(
            eventId,
            withTripEvents: true,
            cancellationToken);

        var now = DateTime.UtcNow;

        drivingEvent.ReviewStatus = ReviewStatus.Dismissed;
        drivingEvent.ReviewNote = note;
        drivingEvent.ReviewedById = reviewerId;
        drivingEvent.ReviewedAt = now;

        // Dismissing the event means the dispute is upheld:
        // the event leaves the trip score (FR-15, FR-18).
        // The trip score is updated in this request; the driver's 30-day score (FR-16)
        // follows in a fire-and-forget background job queued after the save (#23).
        var trip = drivingEvent.Trip;

        if (trip.Status == TripStatus.Completed)
        {
            trip.Score = await _scoring.CalculateTripScoreAsync(trip.Events, cancellationToken);
        }

        RecordDecision(AuditActions.DisputeDismissed, drivingEvent, reviewerId, note);

        await _events.SaveChangesAsync(cancellationToken);

        if (trip.Status == TripStatus.Completed)
        {
            _jobs.EnqueueDriverScoreRecalculation(trip.DriverId);
        }

        await _notifications.NotifyAsync(
            drivingEvent.Trip.DriverId,
            "Dispute upheld: event removed",
            $"Your dispute of the {Describe(drivingEvent)} event on trip #{drivingEvent.TripId} was upheld. " +
            $"The event no longer counts in your score. Note from the safety team: {Shorten(note, 300)}",
            $"/events/{drivingEvent.Id}",
            cancellationToken);

        return DrivingEventDto.From(
            drivingEvent,
            await _events.GetUserFullNameAsync(reviewerId, cancellationToken));
    }

    private async Task<DrivingEvent> GetDisputedEventAsync(
        int eventId,
        bool withTripEvents,
        CancellationToken cancellationToken)
    {
        var drivingEvent = withTripEvents
            ? await _events.GetByIdWithTripEventsAsync(eventId, cancellationToken)
            : await _events.GetByIdAsync(eventId, cancellationToken);

        if (drivingEvent is null)
        {
            throw new NotFoundException($"Driving event {eventId} was not found.");
        }

        if (drivingEvent.ReviewStatus != ReviewStatus.Disputed)
        {
            throw new BadRequestException(
                $"Only disputed events can be accepted or dismissed. This event is {drivingEvent.ReviewStatus}.");
        }

        return drivingEvent;
    }

    /// <summary>Audit log row for a dispute decision (brief §10.1); saved with the decision itself.</summary>
    private void RecordDecision(string action, DrivingEvent e, int reviewerId, string? note) =>
        _auditLog.Record(reviewerId, action, AuditEntities.DrivingEvent, e.Id, new
        {
            eventType = e.Type.ToString(),
            severity = e.Severity.ToString(),
            tripId = e.TripId,
            driverId = e.Trip.DriverId,
            reason = e.DisputeReason is null ? null : Shorten(e.DisputeReason, 300),
            note
        });

    /// <summary>"medium phone use", for notification text.</summary>
    private static string Describe(DrivingEvent e) =>
        $"{e.Severity.ToString().ToLowerInvariant()} {EventLabels.InSentence(e.Type)}";

    /// <summary>
    /// Keeps notifications within the 1000-character Message column;
    /// the full text stays on the event.
    /// </summary>
    private static string Shorten(string text, int max) =>
        text.Length <= max ? text : text[..(max - 3)] + "...";
}
