namespace SafeDrive.Core.Interfaces.External;

/// <summary>
/// Queues background work without the Core layer knowing the job library (Hangfire lives in the API project).
/// Every method returns the id of the queued job.
/// </summary>
public interface IBackgroundJobQueue
{
    /// <summary>Recalculates every driver's score, then flags drivers who became high risk.</summary>
    string EnqueueScoreRecalculation();

    /// <summary>Emails each active driver their scorecard for the last 7 days.</summary>
    string EnqueueWeeklyScorecards();

    /// <summary>Marks coaching sessions that are well past their time as Missed.</summary>
    string EnqueueMissedSessionCheck();

    /// <summary>Fire-and-forget recalculation of one driver (for example after an event is dismissed).</summary>
    string EnqueueDriverScoreRecalculation(int driverId);
}
