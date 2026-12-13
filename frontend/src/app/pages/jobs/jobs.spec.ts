import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RecurringJobStatus } from '../../models/shell.models';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toast';
import { Jobs } from './jobs';

const JOBS: RecurringJobStatus[] = [
  {
    id: 'recalculate-scores',
    name: 'Recalculate driver scores',
    cron: '0 2 * * *',
    timeZone: 'Asia/Amman',
    lastRunAt: '2026-12-13T23:00:00Z',
    lastResult: 'Succeeded',
    nextRunAt: '2026-12-14T23:00:00Z',
  },
  {
    id: 'mark-missed-sessions',
    name: 'Mark missed coaching sessions',
    cron: '30 2 * * *',
    timeZone: 'Asia/Amman',
    lastRunAt: null,
    lastResult: null,
    nextRunAt: '2026-12-14T23:30:00Z',
  },
  {
    id: 'weekly-scorecard',
    name: 'Weekly scorecard email',
    cron: '0 8 * * 0',
    timeZone: 'Asia/Amman',
    lastRunAt: '2026-12-13T05:00:00Z',
    lastResult: 'Failed',
    nextRunAt: '2026-12-20T05:00:00Z',
  },
];

describe('Jobs page', () => {
  let fixture: ComponentFixture<Jobs>;
  let http: HttpTestingController;

  const element = () => fixture.nativeElement as HTMLElement;
  const cards = () => Array.from(element().querySelectorAll('app-panel.job'));
  const runButton = (card: Element) => card.querySelector('button.run') as HTMLButtonElement;

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function open(jobs = JOBS): Promise<void> {
    fixture = TestBed.createComponent(Jobs);
    fixture.detectChanges();
    http.expectOne('/api/admin/jobs').flush(jobs);
    await settle();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Jobs],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { token: () => 'jwt.token' } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shows each job with its schedule in words, last run and result', async () => {
    await open();
    expect(cards()).toHaveLength(3);
    const [scores, sessions, weekly] = cards();
    expect(scores.textContent).toContain('Recalculate driver scores');
    expect(scores.textContent).toContain('Every day at 02:00');
    expect(scores.textContent).toContain('Succeeded');
    expect(scores.textContent).toContain('Asia/Amman');
    expect(sessions.textContent).toContain('Not run yet');
    expect(weekly.textContent).toContain('Every Sunday at 08:00');
    expect(weekly.querySelector('app-badge')?.textContent).toContain('Failed');
  });

  it('links to the Hangfire dashboard with the Admin token', async () => {
    await open();
    const link = Array.from(element().querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Open Hangfire dashboard'),
    )!;
    expect(link.getAttribute('href')).toBe('/hangfire?access_token=jwt.token');
    expect(link.target).toBe('_blank');
  });

  it('runs a job and shows the queued id with its dashboard link', async () => {
    const success = vi.spyOn(TestBed.inject(ToastService), 'success');
    await open();

    runButton(cards()[0]).click();
    fixture.detectChanges();
    expect(runButton(cards()[1]).disabled).toBe(true);
    const req = http.expectOne('/api/admin/jobs/recalculate-scores');
    expect(req.request.method).toBe('POST');
    req.flush(
      { jobId: '57', job: 'recalculate-scores', dashboardUrl: '/hangfire/jobs/details/57' },
      { status: 202, statusText: 'Accepted' },
    );
    fixture.detectChanges();

    expect(success).toHaveBeenCalledWith('Recalculate driver scores was queued as job #57.');
    const queued = cards()[0].querySelector('.queued')!;
    expect(queued.textContent).toContain('Queued as job #57.');
    expect(queued.querySelector('a')?.getAttribute('href')).toBe(
      '/hangfire/jobs/details/57?access_token=jwt.token',
    );
    expect(runButton(cards()[1]).disabled).toBe(false);
  });

  it('asks before sending the weekly scorecards', async () => {
    const confirm = TestBed.inject(ConfirmService);
    await open();

    runButton(cards()[2]).click();
    await settle();
    expect(confirm.pending()?.title).toBe('Send the weekly scorecards now?');
    confirm.answer(false);
    await settle();
    http.expectNone('/api/admin/jobs/weekly-scorecard');

    runButton(cards()[2]).click();
    await settle();
    confirm.answer(true);
    await settle();
    http
      .expectOne('/api/admin/jobs/weekly-scorecard')
      .flush({ jobId: '58', job: 'weekly-scorecard', dashboardUrl: '/hangfire/jobs/details/58' });
  });

  it('shows the API message when a job cannot be started', async () => {
    const error = vi.spyOn(TestBed.inject(ToastService), 'error');
    await open();
    runButton(cards()[1]).click();
    http
      .expectOne('/api/admin/jobs/mark-missed-sessions')
      .flush({ title: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    await settle();
    expect(error).toHaveBeenCalledWith('Forbidden');
    expect(cards()[1].querySelector('.queued')).toBeNull();
  });

  it('has no run button for a job the page does not know', async () => {
    await open([{ ...JOBS[0], id: 'driver-score', name: 'Driver score' }]);
    expect(runButton(cards()[0])).toBeNull();
  });

  it('offers to try again when the jobs cannot be loaded', async () => {
    fixture = TestBed.createComponent(Jobs);
    fixture.detectChanges();
    http.expectOne('/api/admin/jobs').flush(null, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(element().textContent).toContain('The jobs could not be loaded');

    (
      Array.from(element().querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Try again'),
      ) as HTMLButtonElement
    ).click();
    http.expectOne('/api/admin/jobs').flush(JOBS);
    await settle();
    expect(cards()).toHaveLength(3);
  });
});
