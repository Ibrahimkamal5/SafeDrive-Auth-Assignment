import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { PagedResult } from '../../models/api.models';
import type { AuditLogDto } from '../../models/audit-log.models';
import { AuditLog } from './audit-log';

function log(id: number, overrides: Partial<AuditLogDto> = {}): AuditLogDto {
  return {
    id,
    userId: 1,
    userName: 'Ashraf Awwad',
    userRole: 'Admin',
    action: 'RoleChanged',
    entityName: 'User',
    entityId: 7,
    details: '{"user":"Omar Khalil","role":{"from":"Driver","to":"SafetyManager"}}',
    timestamp: '2026-12-21T07:30:00Z',
    ...overrides,
  };
}

function page(items: AuditLogDto[], totalCount = items.length): PagedResult<AuditLogDto> {
  return {
    items,
    page: 1,
    pageSize: 15,
    totalCount,
    totalPages: totalCount ? Math.ceil(totalCount / 15) : 0,
    hasNextPage: totalCount > 15,
    hasPreviousPage: false,
  };
}

describe('Audit log page (brief §10.1)', () => {
  let harness: RouterTestingHarness;
  let router: Router;
  let http: HttpTestingController;

  const element = () => harness.routeNativeElement as HTMLElement;
  const rows = () => Array.from(element().querySelectorAll('tbody tr'));
  const list = (): TestRequest => http.expectOne((r) => r.url === '/api/audit-logs');
  const params = (req: TestRequest) =>
    Object.fromEntries(req.request.params.keys().map((k) => [k, req.request.params.get(k)]));

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  async function open(url: string, items: AuditLogDto[] | null = []): Promise<TestRequest> {
    await harness.navigateByUrl(url);
    harness.detectChanges();
    http
      .expectOne('/api/audit-logs/actors')
      .flush([{ id: 1, fullName: 'Ashraf Awwad', role: 'Admin' }]);
    const req = list();
    if (items) {
      req.flush(page(items));
      await settle();
    }
    return req;
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'audit-log', component: AuditLog }], withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for the first page, newest first, without filters', async () => {
    const req = await open('/audit-log', null);
    expect(params(req)).toEqual({ page: '1', pageSize: '15' });
    req.flush(page([]));
    await settle();
    expect(element().textContent).toContain('Nothing recorded yet');
  });

  it('shows who made each change, the action, the record and what changed', async () => {
    await open('/audit-log', [
      log(1),
      log(2, {
        userId: null,
        userName: null,
        userRole: null,
        action: 'CoachingMissed',
        entityName: 'CoachingSession',
        entityId: 4,
        details: '{"topic":"Harsh braking","scheduledAt":"2026-12-18T09:00:00Z"}',
      }),
    ]);

    const [first, second] = rows();
    expect(first.textContent).toContain('Ashraf Awwad');
    expect(first.textContent).toContain('Role changed');
    expect(first.querySelector('a.record')?.getAttribute('href')).toBe('/users');
    expect(first.querySelector('.chip.old')?.textContent?.trim()).toBe('Driver');
    expect(first.querySelector('.chip.new')?.textContent?.trim()).toBe('Safety Manager');

    expect(second.textContent).toContain('System');
    expect(second.textContent).toContain('Coaching missed');
    expect(second.textContent).toContain('Coaching session #4');
    expect(second.textContent).toContain('18 Dec 2026, 09:00 UTC');
  });

  it('sends the filters from the URL: user, action and whole days in UTC', async () => {
    const req = await open(
      '/audit-log?user=1&action=ScoreRuleChanged&from=2026-12-01&to=2026-12-21',
      null,
    );
    expect(params(req)).toEqual({
      userId: '1',
      action: 'ScoreRuleChanged',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-22T00:00:00.000Z',
      page: '1',
      pageSize: '15',
    });
    req.flush(page([]));
    await settle();
    expect(element().textContent).toContain('No changes match');
  });

  it('asks for background-job changes only when the System user is chosen', async () => {
    const req = await open('/audit-log?user=system', null);
    expect(params(req)).toEqual({ systemOnly: 'true', page: '1', pageSize: '15' });
    req.flush(page([]));
    await settle();
  });

  it('ignores unknown filter values in the URL', async () => {
    const req = await open('/audit-log?user=abc&action=Deleted&from=yesterday', null);
    expect(params(req)).toEqual({ page: '1', pageSize: '15' });
    req.flush(page([]));
    await settle();
  });

  it('does not ask the API when the end date is before the start date', async () => {
    await harness.navigateByUrl('/audit-log?from=2026-12-21&to=2026-12-01');
    harness.detectChanges();
    http.expectOne('/api/audit-logs/actors').flush([]);
    http.expectNone((r) => r.url === '/api/audit-logs');
    await settle();
    expect(element().querySelector('[role=alert]')?.textContent).toContain(
      'The end date must be on or after the start date',
    );
  });

  it('puts a filter change in the URL and goes back to page 1', async () => {
    await open('/audit-log?page=3', []);
    const select = element().querySelectorAll('select')[1] as HTMLSelectElement;
    select.value = 'UserDeactivated';
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(router.url).toBe('/audit-log?action=UserDeactivated');
    list().flush(page([]));
    await settle();
  });

  it('shows the API error and loads again on "Try again"', async () => {
    const req = await open('/audit-log', null);
    req.flush({ detail: 'Database unavailable' }, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(element().textContent).toContain('Database unavailable');
    (element().querySelector('app-empty-state button') as HTMLButtonElement).click();
    await settle();
    list().flush(page([log(1)]));
    await settle();
    expect(rows()).toHaveLength(1);
  });
});
