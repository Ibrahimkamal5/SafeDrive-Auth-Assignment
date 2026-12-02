using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Coaching;

namespace SafeDrive.Core.Interfaces.Services;

public interface ICoachingSessionService
{
    Task<CoachingSessionDto> CreateAsync(
        CreateCoachingSessionRequest request,
        int managerId,
        CancellationToken cancellationToken = default);

    Task<PagedResult<CoachingSessionDto>> SearchAsync(
        CoachingSessionQuery query,
        int userId,
        string userRole,
        CancellationToken cancellationToken = default);

    Task<CoachingSessionDto> GetByIdAsync(
        int sessionId,
        int userId,
        string userRole,
        CancellationToken cancellationToken = default);

    Task<CoachingSessionDto> RescheduleAsync(
        int sessionId,
        RescheduleCoachingSessionRequest request,
        int managerId,
        CancellationToken cancellationToken = default);

    Task<CoachingSessionDto> CompleteAsync(
        int sessionId,
        CompleteCoachingSessionRequest request,
        int managerId,
        CancellationToken cancellationToken = default);

    Task<CoachingSessionDto> MarkMissedAsync(
        int sessionId,
        int managerId,
        CancellationToken cancellationToken = default);
}