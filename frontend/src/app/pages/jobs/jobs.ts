import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { describeCron } from '../../helpers/cron';
import { Tone } from '../../helpers/format';
import { JOB_DESCRIPTIONS, JOB_IDS, JobId, JobQueued } from '../../models/job.models';
import { RecurringJobStatus } from '../../models/shell.models';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { JobsApi, hangfireUrl } from '../../services/jobs';
import { ToastService } from '../../services/toast';

/**
 * Background jobs for the Admin (brief §6.2, #71): the three recurring jobs with their schedule, last run and next
 * run, a "Run now" button for each, and links to the Hangfire dashboard.
 *
 * The weekly scorecard e-mails every active driver, so it asks before running. "Run now" queues a one-off Hangfire
 * job next to the schedule (the recurring job's own last run does not change): the card shows the new job id with
 * a link to its page in the dashboard, where its progress and result can be followed.
 */
@Component({
  selector: 'app-jobs',
  imports: [Badge, DatePipe, EmptyState, Icon, PageHeader, Panel, Skeleton],
  templateUrl: './jobs.html',
  styleUrl: './jobs.css',
})
export class Jobs implements OnInit {
  private readonly api = inject(JobsApi);
  private readonly auth = inject(Auth);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly jobs = signal<RecurringJobStatus[] | null>(null);
  protected readonly loadError = signal<string | null>(null);
  /** The job whose run request is on its way. */
  protected readonly running = signal<JobId | null>(null);
  /** The last run queued from this page, per job. */
  protected readonly queued = signal<Partial<Record<JobId, JobQueued>>>({});

  /** The dashboard home, signed in with the Admin's token. */
  protected readonly dashboardUrl = computed(() => hangfireUrl(this.auth.token()));

  /** Loads the page data once Angular has created the component. */
  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.api.list().subscribe({
      next: (jobs) => this.jobs.set(jobs),
      error: (error: unknown) =>
        this.loadError.set(apiErrorMessage(error, 'The jobs could not be loaded.')),
    });
  }

  protected description(job: RecurringJobStatus): string {
    return JOB_DESCRIPTIONS[job.id as JobId] ?? '';
  }

  protected schedule(job: RecurringJobStatus): string {
    return describeCron(job.cron);
  }

  protected resultTone(result: string | null): Tone {
    switch (result) {
      case 'Succeeded':
        return 'success';
      case 'Failed':
        return 'danger';
      case null:
        return 'neutral';
      default:
        return 'info';
    }
  }

  protected canRun(job: RecurringJobStatus): boolean {
    return (JOB_IDS as readonly string[]).includes(job.id);
  }

  protected queuedFor(job: RecurringJobStatus): JobQueued | undefined {
    return this.queued()[job.id as JobId];
  }

  /** Link to one job's page in the dashboard. */
  protected jobLink(queued: JobQueued): string {
    return hangfireUrl(this.auth.token(), queued.dashboardUrl);
  }

  protected async run(job: RecurringJobStatus): Promise<void> {
    const id = job.id as JobId;
    if (id === 'weekly-scorecard') {
      const confirmed = await this.confirm.ask({
        title: 'Send the weekly scorecards now?',
        message: 'Every active driver gets an e-mail with their scorecard for the last 7 days.',
        confirmLabel: 'Send now',
      });
      if (!confirmed) {
        return;
      }
    }

    this.running.set(id);
    this.api.run(id).subscribe({
      next: (queued) => {
        this.running.set(null);
        this.queued.update((all) => ({ ...all, [id]: queued }));
        this.toast.success(`${job.name} was queued as job #${queued.jobId}.`);
      },
      error: (error: unknown) => {
        this.running.set(null);
        this.toast.error(apiErrorMessage(error, `${job.name} could not be started.`));
      },
    });
  }
}
