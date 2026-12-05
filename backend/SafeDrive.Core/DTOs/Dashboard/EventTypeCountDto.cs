using SafeDrive.Core.Enums;

namespace SafeDrive.Core.DTOs.Dashboard;

/// <summary>Number of non-dismissed events of one type (FR-26, FR-27). Every type is listed, with 0 when unused.</summary>
public sealed record EventTypeCountDto(DrivingEventType Type, int Count);
