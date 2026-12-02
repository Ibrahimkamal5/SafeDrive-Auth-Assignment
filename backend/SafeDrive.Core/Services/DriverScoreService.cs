using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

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

        var result = await ApplyAsync(driver, DateTime.UtcNow, cancellationToken);
        await _repository.SaveChangesAsync(cancellationToken);
        return result;
    }

    public async Task<IReadOnlyList<DriverScoreDto>> RecalculateAllDriversAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;   // one "now" for everyone, so all drivers use the same 30-day window
        var drivers = await _repository.GetAllDriversAsync(cancellationToken);

        var results = new List<DriverScoreDto>(drivers.Count);
        foreach (var driver in drivers)
        {
            results.Add(await ApplyAsync(driver, now, cancellationToken));
        }

        await _repository.SaveChangesAsync(cancellationToken);
        return results;
    }

    private async Task<DriverScoreDto> ApplyAsync(User driver, DateTime utcNow, CancellationToken cancellationToken)
    {
        var samples = await _repository.GetCompletedTripSamplesAsync(
            driver.Id, DriverScoreCalculator.WindowStart(utcNow), cancellationToken);

        var previousLevel = driver.RiskLevel;
        var score = DriverScoreCalculator.Calculate(samples);
        var level = RiskLevelClassifier.Classify(score);

        // Set together: the database rejects a score without a risk level (and the other way round).
        driver.CurrentScore = score;
        driver.RiskLevel = level;

        return new DriverScoreDto(
            driver.Id,
            score,
            level?.ToString() ?? "No data",
            samples.Count,
            BecameHighRisk: previousLevel != RiskLevel.High && level == RiskLevel.High);
    }
}
