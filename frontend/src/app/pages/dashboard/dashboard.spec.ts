import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dashboard } from './dashboard';

const kpis = { activeDrivers: 17, fleetAverageScore: 83.5, highRiskDrivers: 2, eventsThisWeek: 9 };
const weekly = [
  { weekStart: '2026-10-25', averageScore: 72 },
  { weekStart: '2026-11-01', averageScore: 74 },
  { weekStart: '2026-11-08', averageScore: null },
  { weekStart: '2026-11-15', averageScore: 81 },
  { weekStart: '2026-11-22', averageScore: 0 },
  { weekStart: '2026-11-29', averageScore: 80 },
  { weekStart: '2026-12-06', averageScore: null },
  { weekStart: '2026-12-13', averageScore: 83.5 },
];
const events = [
  { type: 'Speeding', count: 12 },
  { type: 'HarshBraking', count: 4 },
  { type: 'HarshAcceleration', count: 0 },
  { type: 'SharpTurn', count: 1 },
  { type: 'PhoneUse', count: 0 },
];

describe('Dashboard (FR-25/26)', () => {
  let fixture: ComponentFixture<Dashboard>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const requestKpis = () => http.expectOne('/api/dashboard/kpis');
  const requestWeekly = () => http.expectOne('/api/dashboard/fleet-score-weekly?weeks=8');
  const requestEvents = () => http.expectOne('/api/dashboard/events-by-type?days=30');

  async function stable() {
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function respond() {
    requestKpis().flush(kpis);
    requestWeekly().flush(weekly);
    requestEvents().flush(events);
    await stable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Dashboard);
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
    fixture.detectChanges();
    await stable();
  });
  afterEach(() => http.verify());

  it('starts with four loading cards and two loading chart panels', async () => {
    expect(el.querySelectorAll('app-stat-card .stat-skeleton')).toHaveLength(4);
    expect(el.querySelectorAll('app-skeleton')).toHaveLength(2);
    await respond();
  });

  it('renders all four exact KPI values, eight weeks, and five event categories', async () => {
    await respond();
    expect(Array.from(el.querySelectorAll('.stat-value'), (v) => v.textContent?.trim())).toEqual([
      '17',
      '83.5',
      '2',
      '9',
    ]);
    expect(el.querySelectorAll('app-weekly-score-chart tbody tr')).toHaveLength(8);
    // Missing weeks are gaps; an actual zero is still a plotted score.
    expect(el.querySelectorAll('.score-point')).toHaveLength(6);
    expect(el.querySelector('.score-line')?.getAttribute('d')?.match(/M/g)).toHaveLength(3);
    expect(el.querySelectorAll('app-event-breakdown-chart li')).toHaveLength(5);
    expect(el.querySelector('app-event-breakdown-chart')?.textContent).toContain(
      'Harsh acceleration',
    );
    expect(
      el.querySelector('app-event-breakdown-chart .bar-fill')?.getAttribute('style'),
    ).toContain('100%');
  });

  it('handles zero counts and no scores without inventing values', async () => {
    requestKpis().flush({
      activeDrivers: 0,
      fleetAverageScore: null,
      highRiskDrivers: 0,
      eventsThisWeek: 0,
    });
    requestWeekly().flush(weekly.map((w) => ({ ...w, averageScore: null })));
    requestEvents().flush(events.map((e) => ({ ...e, count: 0 })));
    await stable();
    expect(Array.from(el.querySelectorAll('.stat-value'), (v) => v.textContent?.trim())).toEqual([
      '0',
      'No data',
      '0',
      '0',
    ]);
    expect(el.textContent).toContain('No score data for these weeks');
    expect(el.textContent).toContain('No driving events in this period');
    expect(el.querySelectorAll('.score-point')).toHaveLength(0);
  });

  it('keeps successful sections visible after an API error and refreshes all data', async () => {
    requestKpis().flush(
      { detail: 'Could not read KPIs' },
      { status: 500, statusText: 'Server Error' },
    );
    requestWeekly().flush(weekly);
    requestEvents().flush(events);
    await stable();
    expect(el.textContent).toContain('Could not read KPIs');
    expect(el.querySelector('app-weekly-score-chart')).not.toBeNull();
    expect(el.querySelector('app-event-breakdown-chart')).not.toBeNull();
    el.querySelector('button')!.click();
    await stable();
    await respond();
    expect(el.querySelectorAll('.stat-value')).toHaveLength(4);
    expect(el.textContent).not.toContain('Could not read KPIs');
  });
});
