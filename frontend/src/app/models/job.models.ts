/**
 * Background jobs (brief §6.2, #23). The state of each recurring job is RecurringJobStatus in shell.models.ts,
 * shared with the sidebar.
 */

/** The three recurring jobs; each id is also the path of its "run now" endpoint. */
export type JobId = 'recalculate-scores' | 'mark-missed-sessions' | 'weekly-scorecard';

export const JOB_IDS: readonly JobId[] = [
  'recalculate-scores',
  'mark-missed-sessions',
  'weekly-scorecard',
];

/** 202 answer of POST /api/admin/jobs/{job}: the queued Hangfire job and its page in the dashboard. */
export interface JobQueued {
  jobId: string;
  job: string;
  /** "/hangfire/jobs/details/{jobId}" */
  dashboardUrl: string;
}

/** What each job does, shown under its name. */
export const JOB_DESCRIPTIONS: Record<JobId, string> = {
  'recalculate-scores':
    'Recalculates every driver’s 30-day score and risk level, then notifies the Safety Managers about drivers who became High risk.',
  'mark-missed-sessions':
    'Marks Scheduled coaching sessions more than 24 hours past their time as Missed.',
  'weekly-scorecard': 'E-mails every active driver their scorecard for the last 7 days.',
};
