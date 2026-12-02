using Hangfire;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.API.Jobs;

/// <summary>Hangfire implementation of <see cref="IBackgroundJobQueue"/>. Jobs run <see cref="IScheduledJobService"/> in their own DI scope.</summary>
public sealed class HangfireJobQueue : IBackgroundJobQueue
{
    private readonly IBackgroundJobClient _client;

    public HangfireJobQueue(IBackgroundJobClient client)
    {
        _client = client;
    }

    public string EnqueueScoreRecalculation() =>
        _client.Enqueue<IScheduledJobService>(j => j.RecalculateScoresAndFlagHighRiskAsync(CancellationToken.None));

    public string EnqueueWeeklyScorecards() =>
        _client.Enqueue<IScheduledJobService>(j => j.SendWeeklyScorecardsAsync(CancellationToken.None));

    public string EnqueueMissedSessionCheck() =>
        _client.Enqueue<IScheduledJobService>(j => j.MarkOverdueSessionsMissedAsync(CancellationToken.None));

    public string EnqueueDriverScoreRecalculation(int driverId) =>
        _client.Enqueue<IScheduledJobService>(j => j.RecalculateDriverAsync(driverId, CancellationToken.None));
}
