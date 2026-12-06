using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SafeDrive.API.Jobs;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Jobs;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Jobs;

namespace SafeDrive.API.Controllers;

/// <summary>
/// Recurring background jobs (brief §6.2, issues #23 and #81). Admins and Safety Managers can read their state;
/// only Admins can run a job now instead of waiting for its schedule. A run queues the job and returns 202 with the
/// job id; progress is visible in <c>/hangfire</c>.
/// </summary>
[ApiController]
[Route("api/admin/jobs")]
[Authorize(Roles = RoleNames.Staff)]
[Produces("application/json")]
public sealed class AdminJobsController : ControllerBase
{
    private readonly IBackgroundJobQueue _jobs;
    private readonly IRecurringJobMonitor _monitor;

    public AdminJobsController(IBackgroundJobQueue jobs, IRecurringJobMonitor monitor)
    {
        _jobs = jobs;
        _monitor = monitor;
    }

    /// <summary>Every recurring job with its schedule, last run, last result and next run (#81).</summary>
    /// <response code="200">The jobs, nightly score job first.</response>
    /// <response code="401">Missing or invalid token.</response>
    /// <response code="403">The caller is a driver.</response>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<RecurringJobStatusDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public ActionResult<IReadOnlyList<RecurringJobStatusDto>> GetJobs() => Ok(_monitor.GetRecurringJobs());

    /// <summary>Recalculates every driver's score, then notifies safety managers about drivers who became High.</summary>
    [HttpPost("recalculate-scores")]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType<JobQueuedDto>(StatusCodes.Status202Accepted)]
    public ActionResult<JobQueuedDto> RecalculateScores() =>
        Queued(_jobs.EnqueueScoreRecalculation(), JobNames.RecalculateScores);

    /// <summary>Emails every active driver their scorecard for the last 7 days.</summary>
    [HttpPost("weekly-scorecard")]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType<JobQueuedDto>(StatusCodes.Status202Accepted)]
    public ActionResult<JobQueuedDto> WeeklyScorecard() =>
        Queued(_jobs.EnqueueWeeklyScorecards(), JobNames.WeeklyScorecard);

    /// <summary>Marks Scheduled coaching sessions more than 24 hours past their time as Missed.</summary>
    [HttpPost("mark-missed-sessions")]
    [Authorize(Roles = RoleNames.Admin)]
    [ProducesResponseType<JobQueuedDto>(StatusCodes.Status202Accepted)]
    public ActionResult<JobQueuedDto> MarkMissedSessions() =>
        Queued(_jobs.EnqueueMissedSessionCheck(), JobNames.MissedSessions);

    private AcceptedResult Queued(string jobId, string job) =>
        Accepted(new JobQueuedDto(jobId, job, $"{HangfireDashboardAuthorization.Path}/jobs/details/{jobId}"));
}
