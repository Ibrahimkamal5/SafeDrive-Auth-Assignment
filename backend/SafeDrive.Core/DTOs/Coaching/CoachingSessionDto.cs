using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.DTOs.DrivingEvents;

namespace SafeDrive.Core.DTOs.Coaching;

public sealed class CoachingSessionDto
{
    public int Id { get; set; }

    public int DriverId { get; set; }

    public string DriverName { get; set; } = string.Empty;

    public int ManagerId { get; set; }

    public string ManagerName { get; set; } = string.Empty;

    public DateTime ScheduledAt { get; set; }

    public string Topic { get; set; } = string.Empty;

    public CoachingSessionStatus Status { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public List<DrivingEventDto> Events { get; set; } = new();

    public static CoachingSessionDto From(CoachingSession session)
    {
        return new CoachingSessionDto
        {
            Id = session.Id,
            DriverId = session.DriverId,
            DriverName = session.Driver.FullName,
            ManagerId = session.ManagerId,
            ManagerName = session.Manager.FullName,
            ScheduledAt = session.ScheduledAt,
            Topic = session.Topic,
            Status = session.Status,
            Notes = session.Notes,
            CreatedAt = session.CreatedAt,
            Events = session.Events
                .Select(e => DrivingEventDto.From(e))
                .ToList()
        };
    }
}