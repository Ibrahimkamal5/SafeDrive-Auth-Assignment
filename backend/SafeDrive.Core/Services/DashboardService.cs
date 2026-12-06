using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Dashboard;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class DashboardService : IDashboardService
{
    private readonly IDashboardRepository _repository;

    public DashboardService(IDashboardRepository repository)
    {
        _repository = repository;
    }

    public async Task<DashboardKpiDto> GetKpisAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var (activeDrivers, averageScore) = await _repository.GetActiveDriversAsync(
            DriverScoreCalculator.WindowStart(now), cancellationToken);
        var highRisk = await _repository.CountHighRiskDriversAsync(cancellationToken);
        var eventsThisWeek = await _repository.CountEventsSinceAsync(WeekCalendar.StartOfWeekUtc(now), cancellationToken);

        return new DashboardKpiDto(activeDrivers, Round(averageScore), highRisk, eventsThisWeek);
    }

    public async Task<IReadOnlyList<FleetScoreWeekDto>> GetFleetScoreWeeklyAsync(
        int weeks, CancellationToken cancellationToken = default)
    {
        var weekStarts = WeekCalendar.LastWeekStarts(DateTime.UtcNow, weeks);
        var history = await _repository.GetScoreHistoryAsync(weekStarts[0], cancellationToken);

        var averages = history
            .GroupBy(h => WeekCalendar.StartOfWeek(h.Date))
            .ToDictionary(g => g.Key, g => g.Average(h => h.Score));

        return weekStarts
            .Select(week => new FleetScoreWeekDto(week, averages.TryGetValue(week, out var avg) ? Round(avg) : null))
            .ToList();
    }

    public async Task<IReadOnlyList<EventTypeCountDto>> GetEventsByTypeAsync(
        int days, CancellationToken cancellationToken = default)
    {
        var counts = await _repository.CountEventsByTypeAsync(DateTime.UtcNow.AddDays(-days), null, cancellationToken);
        return AllTypes(counts);
    }

    public async Task<DashboardActivityDto> GetActivityAsync(CancellationToken cancellationToken = default)
    {
        var tripsInProgress = await _repository.CountTripsInProgressAsync(cancellationToken);
        var openDisputes = await _repository.CountOpenDisputesAsync(cancellationToken);
        return new DashboardActivityDto(tripsInProgress, openDisputes);
    }

    /// <summary>Every event type in enum order, with 0 for the types that have no events.</summary>
    internal static IReadOnlyList<EventTypeCountDto> AllTypes(IReadOnlyDictionary<DrivingEventType, int> counts) =>
        Enum.GetValues<DrivingEventType>()
            .Select(type => new EventTypeCountDto(type, counts.GetValueOrDefault(type)))
            .ToList();

    internal static decimal? Round(decimal? value) =>
        value is null ? null : Math.Round(value.Value, DriverScoreCalculator.Decimals, MidpointRounding.AwayFromZero);
}
