using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Reports;
using SafeDrive.Core.DTOs.Scorecard;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class ScorecardService : IScorecardService
{
    /// <summary>Weeks shown on the scorecard chart (brief FR-27).</summary>
    public const int ChartWeeks = 8;

    /// <summary>Longest period one export may cover, to keep the files and the queries small.</summary>
    public const int MaxReportDays = 366;

    private readonly IScorecardRepository _repository;
    private readonly IDashboardRepository _dashboard;
    private readonly IReadOnlyDictionary<string, IScorecardReportWriter> _writers;

    public ScorecardService(
        IScorecardRepository repository,
        IDashboardRepository dashboard,
        IEnumerable<IScorecardReportWriter> writers)
    {
        _repository = repository;
        _dashboard = dashboard;
        _writers = writers.ToDictionary(w => w.Format, StringComparer.OrdinalIgnoreCase);
    }

    public async Task<DriverScorecardDto> GetScorecardAsync(int driverId, CancellationToken cancellationToken = default)
    {
        var driver = await _repository.GetDriverAsync(driverId, cancellationToken)
                     ?? throw new NotFoundException($"Driver {driverId} was not found.");

        var now = DateTime.UtcNow;
        var weekStarts = WeekCalendar.LastWeekStarts(now, ChartWeeks);
        var history = await _repository.GetScoreHistoryAsync(driverId, weekStarts[0], cancellationToken);
        var averages = history
            .GroupBy(h => WeekCalendar.StartOfWeek(h.Date))
            .ToDictionary(g => g.Key, g => g.Average(h => h.Score));

        var events = await _dashboard.CountEventsByTypeAsync(
            DriverScoreCalculator.WindowStart(now), driverId, cancellationToken);

        return new DriverScorecardDto(
            driver.Id,
            driver.FullName,
            driver.CurrentScore,
            driver.RiskLevel?.ToString() ?? NoData,
            weekStarts.Select(w => new ScoreWeekDto(w, averages.TryGetValue(w, out var avg) ? DashboardService.Round(avg) : null)).ToList(),
            DashboardService.AllTypes(events));
    }

    public async Task<ReportFile> ExportAsync(
        ScorecardReportQuery query, int callerId, bool callerIsDriver, CancellationToken cancellationToken = default)
    {
        if (callerIsDriver)
        {
            if (query.DriverId is int requested && requested != callerId)
            {
                throw new ForbiddenException("Drivers can only export their own scorecard.");
            }
            query.DriverId = callerId;
        }

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var to = query.To ?? today;
        var from = query.From ?? to.AddDays(-(DriverScoreCalculator.WindowDays - 1));

        if (from > to)
        {
            throw new BadRequestException("'from' must be on or before 'to'.");
        }
        if (to.DayNumber - from.DayNumber + 1 > MaxReportDays)
        {
            throw new BadRequestException($"The period can cover at most {MaxReportDays} days.");
        }
        if (!_writers.TryGetValue(query.Format, out var writer))
        {
            throw new BadRequestException("Format must be xlsx or pdf.");
        }

        if (query.DriverId is int driverId && await _repository.GetDriverAsync(driverId, cancellationToken) is null)
        {
            throw new NotFoundException($"Driver {driverId} was not found.");
        }

        var data = await _repository.GetReportDataAsync(
            query.DriverId,
            from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
            to.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
            cancellationToken);

        var rows = data.Select(d =>
        {
            var score = DriverScoreCalculator.Calculate(d.Trips);
            return new ScorecardReportRow(
                d.DriverId,
                d.FullName,
                d.Email,
                d.LicenceNumber,
                d.Trips.Count,
                d.Trips.Sum(t => t.DistanceKm),
                score,
                RiskLevelClassifier.Classify(score)?.ToString() ?? NoData,
                Enum.GetValues<DrivingEventType>().ToDictionary(t => t, t => d.EventsByType.GetValueOrDefault(t)),
                d.CoachingSessions);
        }).ToList();

        var report = new ScorecardReport(from, to, DateTime.UtcNow, rows);
        var fileName = $"safedrive-scorecard-{from:yyyyMMdd}-{to:yyyyMMdd}.{writer.Format}";
        return new ReportFile(writer.Write(report), writer.ContentType, fileName);
    }

    private const string NoData = "No data";
}
