import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { authInterceptor } from '../../interceptors/auth-interceptor';
import type { DriverScorecardDto } from '../../models/scorecard.models';
import type { Role } from '../../models/user.models';

const scorecard = (id = 7): DriverScorecardDto => ({
  driverId: id,
  fullName: 'Test Driver ' + id,
  currentScore: 82.5,
  riskLevel: 'Low',
  weekly: [
    { weekStart: '2026-10-25', score: 0 },
    { weekStart: '2026-11-01', score: 70 },
    { weekStart: '2026-11-08', score: null },
    { weekStart: '2026-11-15', score: 80 },
    { weekStart: '2026-11-22', score: 75 },
    { weekStart: '2026-11-29', score: 79 },
    { weekStart: '2026-12-06', score: 85 },
    { weekStart: '2026-12-13', score: 82.5 },
  ],
  eventsByType: [
    { type: 'Speeding', count: 5 },
    { type: 'HarshBraking', count: 2 },
    { type: 'HarshAcceleration', count: 0 },
    { type: 'SharpTurn', count: 1 },
    { type: 'PhoneUse', count: 0 },
  ],
});

describe('Scorecard routes and UI (FR-27)', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;
  const el = () => harness.routeNativeElement as HTMLElement;

  async function setup(role: Role) {
    localStorage.setItem(
      'safedrive.session',
      JSON.stringify({
        token: 'test-token',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        user: { id: 7, role, fullName: 'Test User', mustChangePassword: false },
      }),
    );
    // jsdom has no canvas: the tests check the data and options given to Chart.js instead.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  }

  async function open(url: string) {
    await harness.navigateByUrl(url);
    harness.detectChanges();
  }

  async function stable() {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  afterEach(() => {
    // The badge shelf asks for the driver's badges on its own; these tests are about the scorecard.
    http.match((r) => r.url.startsWith('/api/badges')).forEach((r) => r.flush([]));
    http.verify();
    localStorage.clear();
  });

  it('uses /me even if the driver adds another ID as a query parameter', async () => {
    await setup('Driver');
    await open('/scorecard?id=999');
    expect(el().textContent).toContain('My scorecard');
    expect(el().querySelector('app-skeleton')).not.toBeNull();
    expect(el().querySelector('a[href="/drivers"]')).toBeNull();
    const req = http.expectOne('/api/scorecard/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-token');
    req.flush(scorecard());
    await stable();
    expect(el().textContent).toContain('Test Driver 7');
    expect(el().querySelector('app-gauge')?.textContent).toContain('82.5');
    expect(el().querySelector('app-risk-badge')?.textContent).toContain('Low');
    expect(el().querySelectorAll('app-weekly-score-chart tbody tr')).toHaveLength(8);
    expect(el().querySelectorAll('app-weekly-score-chart canvas[baseChart]')).toHaveLength(1);
    expect(el().querySelectorAll('app-event-breakdown-chart tbody tr')).toHaveLength(5);
  });

  it('blocks drivers from opening the staff scorecard route', async () => {
    await setup('Driver');
    await open('/drivers/42');
    expect(TestBed.inject(Router).url).toBe('/forbidden');
    http.expectNone('/api/scorecard/42');
  });

  for (const role of ['Admin', 'SafetyManager'] as const) {
    it(`lets ${role} open a driver scorecard and navigate back to Drivers`, async () => {
      await setup(role);
      await open('/drivers/42');
      const req = http.expectOne('/api/scorecard/42');
      expect(req.request.headers.get('Authorization')).toBe('Bearer test-token');
      req.flush(scorecard(42));
      await stable();
      expect(el().textContent).toContain('Driver scorecard');
      expect(el().textContent).toContain('Test Driver 42');
      expect(el().querySelector('a[href="/drivers"]')).not.toBeNull();
    });
  }

  it("shows the driver's badges on the staff scorecard (brief §10.1)", async () => {
    await setup('Admin');
    await open('/drivers/42');
    http.expectOne('/api/scorecard/42').flush(scorecard(42));
    await stable();
    http.expectOne('/api/badges/drivers/42').flush([
      {
        badgeId: 2,
        name: 'Clean Month',
        description: '90+',
        icon: 'clean',
        earnedAt: '2026-12-21T23:00:00Z',
      },
      {
        badgeId: 2,
        name: 'Clean Month',
        description: '90+',
        icon: 'clean',
        earnedAt: '2026-11-10T23:00:00Z',
      },
    ]);
    await stable();
    const shelf = el().querySelector('app-badge-shelf');
    expect(shelf?.textContent).toContain('Clean Month');
    expect(shelf?.textContent).toContain('×2');
  });

  it('shows no data correctly when the current score is null and all event counts are zero', async () => {
    await setup('Driver');
    await open('/scorecard');
    const body = scorecard();
    http.expectOne('/api/scorecard/me').flush({
      ...body,
      currentScore: null,
      riskLevel: 'No data',
      weekly: body.weekly.map((w) => ({ ...w, score: null })),
      eventsByType: body.eventsByType.map((e) => ({ ...e, count: 0 })),
    });
    await stable();
    expect(el().querySelector('app-risk-badge')?.textContent).toContain('No data');
    expect(el().textContent).toContain('No score data yet');
    expect(el().textContent).toContain('No driving events in this period');
    expect(el().querySelectorAll('app-event-breakdown-chart canvas')).toHaveLength(0);
  });

  it('displays API errors and retries the same driver', async () => {
    await setup('Admin');
    await open('/drivers/42');
    http
      .expectOne('/api/scorecard/42')
      .flush({ detail: 'Driver not found' }, { status: 404, statusText: 'Not Found' });
    await stable();
    expect(el().textContent).toContain('Driver not found');
    el().querySelector<HTMLButtonElement>('app-empty-state button')!.click();
    await stable();
    http.expectOne('/api/scorecard/42').flush(scorecard(42));
    await stable();
    expect(el().textContent).toContain('Test Driver 42');
  });

  it('rejects invalid IDs without calling the API', async () => {
    await setup('Admin');
    await open('/drivers/invalid');
    expect(el().textContent).toContain('Enter a valid driver ID');
    http.expectNone((req) => req.url.startsWith('/api/scorecard/'));
  });

  it('cancels stale requests when staff navigate directly between drivers', async () => {
    await setup('SafetyManager');
    await open('/drivers/42');
    const stale = http.expectOne('/api/scorecard/42');
    await open('/drivers/43');
    expect(stale.cancelled).toBe(true);
    http.expectOne('/api/scorecard/43').flush(scorecard(43));
    await stable();
    expect(el().textContent).toContain('Test Driver 43');
    expect(el().textContent).not.toContain('Test Driver 42');
  });
});
