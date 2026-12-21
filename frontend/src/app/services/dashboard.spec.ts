import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DashboardApi } from './dashboard';

describe('DashboardApi (FR-25/26)', () => {
  let api: DashboardApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(DashboardApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('gets KPI values unchanged, including null and zero', () => {
    const body = {
      activeDrivers: 0,
      fleetAverageScore: null,
      highRiskDrivers: 0,
      eventsThisWeek: 7,
    };
    api.kpis().subscribe((value) => expect(value).toEqual(body));
    const req = http.expectOne('/api/dashboard/kpis');
    expect(req.request.method).toBe('GET');
    req.flush(body);
  });

  it('requests eight weeks and preserves null values', () => {
    const body = [{ weekStart: '2026-10-25', averageScore: null }];
    api.weeklyFleetScore().subscribe((value) => expect(value).toEqual(body));
    const req = http.expectOne('/api/dashboard/fleet-score-weekly?weeks=8');
    expect(req.request.method).toBe('GET');
    req.flush(body);
  });

  it('requests thirty days of event counts', () => {
    const body = [{ type: 'Speeding', count: 0 }];
    api.eventsByType().subscribe((value) => expect(value).toEqual(body));
    const req = http.expectOne('/api/dashboard/events-by-type?days=30');
    expect(req.request.method).toBe('GET');
    req.flush(body);
  });
});
