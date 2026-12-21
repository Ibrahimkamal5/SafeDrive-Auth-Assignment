
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Coaching;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class CoachingSessionService : ICoachingSessionService
{
    private readonly ICoachingSessionRepository _repository;
    private readonly INotificationService _notifications;
    private readonly IAuditLogService _auditLog;

    public CoachingSessionService(
        ICoachingSessionRepository repository,
        INotificationService notifications,
        IAuditLogService auditLog)
    {
        _repository = repository;
        _notifications = notifications;
        _auditLog = auditLog;
    }

    // FR-22: Schedule a coaching session.
    public async Task<CoachingSessionDto> CreateAsync(
        CreateCoachingSessionRequest request,
        int managerId,
        CancellationToken cancellationToken = default)
    {
        var manager = await GetActiveStaffAsync(managerId, cancellationToken);

        if (request.DriverId is null || request.DriverId <= 0)
        {
            throw new BadRequestException("A valid driver is required.");
        }

        if (request.ScheduledAt is null ||
            request.ScheduledAt.Value.UtcDateTime <= DateTime.UtcNow)
        {
            throw new BadRequestException(
                "The coaching session must be scheduled for a future date and time.");
        }

        if (string.IsNullOrWhiteSpace(request.Topic) ||
            request.Topic.Trim().Length < 3 ||
            request.Topic.Trim().Length > 200)
        {
            throw new BadRequestException(
                "Topic must be between 3 and 200 characters.");
        }

        if (request.EventIds is null || request.EventIds.Count == 0)
        {
            throw new BadRequestException(
                "At least one driving event must be linked to the session.");
        }

        if (request.EventIds.Any(id => id <= 0) ||
            request.EventIds.Distinct().Count() != request.EventIds.Count)
        {
            throw new BadRequestException(
                "Event IDs must be valid and unique.");
        }

        var driver = await _repository.GetUserByIdAsync(
            request.DriverId.Value,
            cancellationToken);

        if (driver is null)
        {
            throw new NotFoundException("Driver not found.");
        }

        if (driver.Role.Name != RoleNames.Driver)
        {
            throw new BadRequestException(
                "The selected user is not a driver.");
        }

        if (!driver.IsActive)
        {
            throw new BadRequestException(
                "Cannot schedule a session for an inactive driver.");
        }

        var events = await _repository.GetEventsByIdsAsync(
            request.EventIds,
            cancellationToken);

        if (events.Count != request.EventIds.Count)
        {
            throw new NotFoundException(
                "One or more driving events were not found.");
        }

        if (events.Any(e => e.Trip.DriverId != driver.Id))
        {
            throw new BadRequestException(
                "All linked events must belong to the selected driver.");
        }

        // A dismissed event was removed from the driver's score after a dispute (FR-21),
        // so it cannot be the subject of a coaching session.
        if (events.Any(e => e.ReviewStatus == ReviewStatus.Dismissed))
        {
            throw new BadRequestException(
                "Dismissed events cannot be linked to a coaching session.");
        }

        var session = new CoachingSession
        {
            DriverId = driver.Id,
            Driver = driver,
            ManagerId = manager.Id,
            Manager = manager,
            ScheduledAt = request.ScheduledAt.Value.UtcDateTime,
            Topic = request.Topic.Trim(),
            Status = CoachingSessionStatus.Scheduled,
            CreatedAt = DateTime.UtcNow,
            Events = events
        };

        await _repository.AddAsync(session, cancellationToken);

        // Save the session before sending notifications.
        await _repository.SaveChangesAsync(cancellationToken);

        // The new session's id exists only after the first save, so its audit row is saved right after it.
        Record(AuditActions.CoachingScheduled, session, managerId, new
        {
            eventIds = session.Events.Select(e => e.Id).ToList()
        });
        await _repository.SaveChangesAsync(cancellationToken);

        await _notifications.NotifyAsync(
            driver.Id,
            "Coaching session scheduled",
            $"A coaching session has been scheduled for {session.ScheduledAt:yyyy-MM-dd HH:mm} UTC. Topic: {session.Topic}",
            "/coaching-sessions",
            cancellationToken);

        var savedSession = await _repository.GetByIdAsync(
            session.Id,
            cancellationToken);

        return CoachingSessionDto.From(savedSession!);
    }

    // FR-22: Driver sees own sessions; staff can see all sessions.
    public async Task<PagedResult<CoachingSessionDto>> SearchAsync(
        CoachingSessionQuery query,
        int userId,
        string userRole,
        CancellationToken cancellationToken = default)
    {
        if (string.Equals(userRole, RoleNames.Driver, StringComparison.OrdinalIgnoreCase))
        {
            query.DriverId = userId;
        }
        else if (!IsStaff(userRole))
        {
            throw new ForbiddenException(
                "You are not allowed to view coaching sessions.");
        }

        if (query.From.HasValue && query.To.HasValue &&
            query.From.Value > query.To.Value)
        {
            throw new BadRequestException(
                "The From date cannot be later than the To date.");
        }

        if (!string.Equals(query.SortBy, "scheduledAt", StringComparison.OrdinalIgnoreCase))
        {
            throw new BadRequestException("SortBy must be scheduledAt.");
        }

        if (!string.Equals(query.SortDirection, "asc", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase))
        {
            throw new BadRequestException("SortDirection must be asc or desc.");
        }

        var result = await _repository.SearchAsync(
            query,
            cancellationToken);

        return result.Map(CoachingSessionDto.From);
    }

    // FR-22: Get session details.
    public async Task<CoachingSessionDto> GetByIdAsync(
        int sessionId,
        int userId,
        string userRole,
        CancellationToken cancellationToken = default)
    {
        var session = await _repository.GetByIdAsync(
            sessionId,
            cancellationToken);

        if (session is null)
        {
            throw new NotFoundException("Coaching session not found.");
        }

        if (string.Equals(userRole, RoleNames.Driver, StringComparison.OrdinalIgnoreCase))
        {
            if (session.DriverId != userId)
            {
                throw new NotFoundException("Coaching session not found.");
            }
        }
        else if (!IsStaff(userRole))
        {
            throw new ForbiddenException(
                "You are not allowed to view coaching sessions.");
        }

        return CoachingSessionDto.From(session);
    }

    // FR-22: Reschedule and notify the driver.
    public async Task<CoachingSessionDto> RescheduleAsync(
        int sessionId,
        RescheduleCoachingSessionRequest request,
        int managerId,
        CancellationToken cancellationToken = default)
    {
        await GetActiveStaffAsync(managerId, cancellationToken);

        var session = await GetSessionOrThrowAsync(
            sessionId,
            cancellationToken);

        EnsureScheduled(session);

        if (request.ScheduledAt is null ||
            request.ScheduledAt.Value.UtcDateTime <= DateTime.UtcNow)
        {
            throw new BadRequestException(
                "The new session date and time must be in the future.");
        }

        var previousTime = session.ScheduledAt;
        session.ScheduledAt = request.ScheduledAt.Value.UtcDateTime;
        Record(AuditActions.CoachingRescheduled, session, managerId, new
        {
            scheduledAt = new { from = previousTime, to = session.ScheduledAt }
        });

        // Save the new date before sending the notification.
        await _repository.SaveChangesAsync(cancellationToken);

        await _notifications.NotifyAsync(
            session.DriverId,
            "Coaching session rescheduled",
            $"Your coaching session has been rescheduled to {session.ScheduledAt:yyyy-MM-dd HH:mm} UTC. Topic: {session.Topic}",
            "/coaching-sessions",
            cancellationToken);

        return CoachingSessionDto.From(session);
    }

    // FR-23: Complete a session. Notes are required.
    public async Task<CoachingSessionDto> CompleteAsync(
        int sessionId,
        CompleteCoachingSessionRequest request,
        int managerId,
        CancellationToken cancellationToken = default)
    {
        await GetActiveStaffAsync(managerId, cancellationToken);

        var session = await GetSessionOrThrowAsync(
            sessionId,
            cancellationToken);

        EnsureScheduled(session);

        if (DateTime.UtcNow < session.ScheduledAt)
        {
            throw new BadRequestException(
                "A coaching session can only be completed once its scheduled time has started.");
        }

        if (string.IsNullOrWhiteSpace(request.Notes))
        {
            throw new BadRequestException(
                "Notes are required to complete a coaching session.");
        }

        if (request.Notes.Trim().Length < 3 ||
            request.Notes.Trim().Length > 2000)
        {
            throw new BadRequestException(
                "Notes must be between 3 and 2000 characters.");
        }

        session.Notes = request.Notes.Trim();
        session.Status = CoachingSessionStatus.Completed;
        Record(AuditActions.CoachingCompleted, session, managerId, details: null);

        await _repository.SaveChangesAsync(cancellationToken);

        return CoachingSessionDto.From(session);
    }

    // FR-23: A session can be marked as missed only after its scheduled time.
    public async Task<CoachingSessionDto> MarkMissedAsync(
        int sessionId,
        int managerId,
        CancellationToken cancellationToken = default)
    {
        await GetActiveStaffAsync(managerId, cancellationToken);

        var session = await GetSessionOrThrowAsync(
            sessionId,
            cancellationToken);

        EnsureScheduled(session);

        if (DateTime.UtcNow < session.ScheduledAt)
        {
            throw new BadRequestException(
                "A coaching session can only be marked as missed after its scheduled time.");
        }

        session.Status = CoachingSessionStatus.Missed;
        Record(AuditActions.CoachingMissed, session, managerId, details: null);

        await _repository.SaveChangesAsync(cancellationToken);

        return CoachingSessionDto.From(session);
    }

    private async Task<User> GetActiveStaffAsync(
        int userId,
        CancellationToken cancellationToken)
    {
        var user = await _repository.GetUserByIdAsync(
            userId,
            cancellationToken);

        if (user is null)
        {
            throw new NotFoundException("User not found.");
        }

        if (!user.IsActive)
        {
            throw new ForbiddenException("Your account is inactive.");
        }

        if (!IsStaff(user.Role.Name))
        {
            throw new ForbiddenException(
                "Only Admins and Safety Managers can manage coaching sessions.");
        }

        return user;
    }

    private async Task<CoachingSession> GetSessionOrThrowAsync(
        int sessionId,
        CancellationToken cancellationToken)
    {
        return await _repository.GetByIdAsync(
                   sessionId,
                   cancellationToken)
               ?? throw new NotFoundException(
                   "Coaching session not found.");
    }

    /// <summary>Audit log row for a session change (brief §10.1): topic and driver, plus what changed.</summary>
    private void Record(string action, CoachingSession session, int managerId, object? details) =>
        _auditLog.Record(managerId, action, AuditEntities.CoachingSession, session.Id, new
        {
            topic = session.Topic,
            driver = session.Driver?.FullName,
            scheduledAt = session.ScheduledAt,
            changes = details
        });

    private static void EnsureScheduled(CoachingSession session)
    {
        if (session.Status != CoachingSessionStatus.Scheduled)
        {
            throw new BadRequestException(
                "Only Scheduled sessions can be changed. Completed and Missed sessions are final.");
        }
    }

    private static bool IsStaff(string role)
    {
        return string.Equals(role, RoleNames.Admin, StringComparison.OrdinalIgnoreCase)
            || string.Equals(role, RoleNames.SafetyManager, StringComparison.OrdinalIgnoreCase);
    }
}
