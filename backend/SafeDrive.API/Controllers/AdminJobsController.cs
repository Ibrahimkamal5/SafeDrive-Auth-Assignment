using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Jobs;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Jobs;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Jobs;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Admin buttons that run a recurring job now instead of waiting for its schedule (brief §6.2, issue #23).
/// Each call queues the job and returns 202 with the job id; progress is visible in <c>/hangfire</c>.
/// </summary>
[ApiController]
[Route("api/admin/jobs")]
[Authorize(Roles = RoleNames.Admin)]
[Produces("application/json")]
public sealed class AdminJobsController : ControllerBase
{
    private readonly IBackgroundJobQueue _jobs;

    public AdminJobsController(IBackgroundJobQueue jobs)
    {
        _jobs = jobs;
    }

    /// <summary>Recalculates every driver's score, then notifies safety managers about drivers who became High.</summary>
    [HttpPost("recalculate-scores")]
    [ProducesResponseType<JobQueuedDto>(StatusCodes.Status202Accepted)]
    public ActionResult<JobQueuedDto> RecalculateScores() =>
        Queued(_jobs.EnqueueScoreRecalculation(), JobNames.RecalculateScores);

    /// <summary>Emails every active driver their scorecard for the last 7 days.</summary>
    [HttpPost("weekly-scorecard")]
    [ProducesResponseType<JobQueuedDto>(StatusCodes.Status202Accepted)]
    public ActionResult<JobQueuedDto> WeeklyScorecard() =>
        Queued(_jobs.EnqueueWeeklyScorecards(), JobNames.WeeklyScorecard);

    /// <summary>Marks Scheduled coaching sessions more than 24 hours past their time as Missed.</summary>
    [HttpPost("mark-missed-sessions")]
    [ProducesResponseType<JobQueuedDto>(StatusCodes.Status202Accepted)]
    public ActionResult<JobQueuedDto> MarkMissedSessions() =>
        Queued(_jobs.EnqueueMissedSessionCheck(), JobNames.MissedSessions);

    private AcceptedResult Queued(string jobId, string job) =>
        Accepted(new JobQueuedDto(jobId, job, $"{HangfireDashboardAuthorization.Path}/jobs/details/{jobId}"));
}
