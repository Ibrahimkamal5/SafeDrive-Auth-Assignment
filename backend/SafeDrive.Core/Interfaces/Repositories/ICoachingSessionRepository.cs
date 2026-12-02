using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Coaching;
using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface ICoachingSessionRepository
{
    Task<User?> GetUserByIdAsync(
        int userId,
        CancellationToken cancellationToken = default);

    Task<List<DrivingEvent>> GetEventsByIdsAsync(
        IReadOnlyCollection<int> eventIds,
        CancellationToken cancellationToken = default);

    Task AddAsync(
        CoachingSession session,
        CancellationToken cancellationToken = default);

    Task<CoachingSession?> GetByIdAsync(
        int sessionId,
        CancellationToken cancellationToken = default);

    Task<PagedResult<CoachingSession>> SearchAsync(
        CoachingSessionQuery query,
        CancellationToken cancellationToken = default);

    Task AddNotificationAsync(
        Notification notification,
        CancellationToken cancellationToken = default);

    Task SaveChangesAsync(
        CancellationToken cancellationToken = default);
}