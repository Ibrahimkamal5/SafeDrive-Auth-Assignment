using SafeDrive.Core.DTOs.Jobs;

namespace SafeDrive.Core.Interfaces.External;

/// <summary>
/// Reads the state of the recurring background jobs (#81). Core only knows this interface; the API implements it
/// with Hangfire's storage, like <see cref="IBackgroundJobQueue"/>.
/// </summary>
public interface IRecurringJobMonitor
{
    /// <summary>Every recurring job, in a fixed order.</summary>
    IReadOnlyList<RecurringJobStatusDto> GetRecurringJobs();
}
