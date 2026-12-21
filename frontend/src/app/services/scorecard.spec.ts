import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ScorecardApi } from './scorecard';

describe('ScorecardApi (FR-27)', () => {
  let http: HttpTestingController;
  let api: ScorecardApi;
  const body = {
    driverId: 7,
    fullName: 'Test Driver',
    currentScore: null,
    riskLevel: 'No data',
    weekly: [],
    eventsByType: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ScorecardApi);
  });
  afterEach(() => http.verify());

  it('uses the authenticated driver endpoint for own data', () => {
    api.mine().subscribe((data) => expect(data).toEqual(body));
    const req = http.expectOne('/api/scorecard/me');
    expect(req.request.method).toBe('GET');
    req.flush(body);
  });

  it('uses the requested driver ID for staff', () => {
    api.forDriver(7).subscribe((data) => expect(data).toEqual(body));
    const req = http.expectOne('/api/scorecard/7');
    expect(req.request.method).toBe('GET');
    req.flush(body);
  });
});
