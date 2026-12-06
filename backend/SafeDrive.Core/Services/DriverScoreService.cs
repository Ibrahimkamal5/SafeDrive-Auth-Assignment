using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

/// <summary>
/// Driver 30-day score (FR-16), risk level (FR-17) and the daily score history (FR-18).
/// Every recalculation, whatever triggered it (a trip ending, a dismissed event, the nightly job or an Admin),
/// also keeps the driver's history row of the current UTC day up to date: one row per driver per day,
/// holding the last score calculated that day.
/// </summary>
public sealed class DriverScoreService : IDriverScoreService
{
    private readonly IDriverScoreRepository _repository;

    public DriverScoreService(IDriverScoreRepository repository)
    {
        _repository = repository;
    }

    public async Task<DriverScoreDto> RecalculateDriverAsync(int driverId, CancellationToken cancellationToken = default)
    {
        var driver = await _repository.GetDriverAsync(driverId, cancellationToken)
                     ?? throw new NotFoundException("Driver not found.");

        var now = DateTime.UtcNow;
        var today = DateOnly.FromDateTime(now);
        var historyOfToday = await _repository.GetHistoryRowsAsync(today, driverId, cancellationToken);

        var result = await ApplyAsync(driver, now, historyOfToday, cancellationToken);
        await _repository.SaveChangesAsync(cancellationToken);
        return result;
    }

    public async Task<IReadOnlyList<DriverScoreDto>> RecalculateAllDriversAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;   // one "now" for everyone, so all drivers use the same 30-day window and day
        var drivers = await _repository.GetAllDriversAsync(cancellationToken);
        var historyOfToday = await _repository.GetHistoryRowsAsync(DateOnly.FromDateTime(now), cancellationToken: cancellationToken);

        var results = new List<DriverScoreDto>(drivers.Count);
        foreach (var driver in drivers)
        {
            results.Add(await ApplyAsync(driver, now, historyOfToday, cancellationToken));
        }

        await _repository.SaveChangesAsync(cancellationToken);
        return results;
    }

    public async Task<IReadOnlyList<ScoreHistoryPointDto>> GetHistoryAsync(
        int driverId,
        ScoreHistoryQuery query,
        int? onlyForDriverId,
        CancellationToken cancellationToken = default)
    {
        // A driver may read only their own history; another driver's id is reported as not found,
        // so the id reveals nothing.
        if (onlyForDriverId is not null && onlyForDriverId != driverId)
        {
            throw new NotFoundException("Driver not found.");
        }

        var to = query.To ?? DateOnly.FromDateTime(DateTime.UtcNow);
        var from = query.From ?? to.AddDays(-(ScoreHistoryQuery.DefaultDays - 1));

        if (from > to)
        {
            throw new BadRequestException("From must be on or before To.");
        }

        if (to.DayNumber - from.DayNumber + 1 > ScoreHistoryQuery.MaxDays)
        {
            throw new BadRequestException($"The range can cover at most {ScoreHistoryQuery.MaxDays} days.");
        }

        if (!await _repository.DriverExistsAsync(driverId, cancellationToken))
        {
            throw new NotFoundException("Driver not found.");
        }

        return await _repository.GetHistoryAsync(driverId, from, to, cancellationToken);
    }

    private async Task<DriverScoreDto> ApplyAsync(
        User driver,
        DateTime utcNow,
        Dictionary<int, DriverScoreHistory> historyOfToday,
        CancellationToken cancellationToken)
    {
        var samples = await _repository.GetCompletedTripSamplesAsync(
            driver.Id, DriverScoreCalculator.WindowStart(utcNow), cancellationToken);

        var previousLevel = driver.RiskLevel;
        var score = DriverScoreCalculator.Calculate(samples);
        var level = RiskLevelClassifier.Classify(score);

        // Set together: the database rejects a score without a risk level (and the other way round).
        driver.CurrentScore = score;
        driver.RiskLevel = level;

        RecordHistory(driver.Id, DateOnly.FromDateTime(utcNow), score, historyOfToday);

        return new DriverScoreDto(
            driver.Id,
            score,
            level?.ToString() ?? "No data",
            samples.Count,
            BecameHighRisk: previousLevel != RiskLevel.High && level == RiskLevel.High);
    }

    /// <summary>
    /// Keeps the driver's row of the day in step with the new score. A driver with "No data" has no score
    /// to chart, so a row saved earlier the same day is removed rather than left showing an old value.
    /// </summary>
    private void RecordHistory(int driverId, DateOnly date, decimal? score, Dictionary<int, DriverScoreHistory> historyOfToday)
    {
        historyOfToday.TryGetValue(driverId, out var row);

        if (score is null)
        {
            if (row is not null)
            {
                _repository.RemoveHistoryRow(row);
                historyOfToday.Remove(driverId);
            }

            return;
        }

        if (row is null)
        {
            row = new DriverScoreHistory { DriverId = driverId, Date = date, Score = score.Value };
            _repository.AddHistoryRow(row);
            historyOfToday[driverId] = row;
        }
        else
        {
            row.Score = score.Value;
        }
    }
}
