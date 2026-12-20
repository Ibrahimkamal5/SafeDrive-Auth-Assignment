import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TripDto } from '../models/trip.models';
import { TripsApi } from './trips';

const trip: TripDto = {
  id: 41,
  driverId: 4,
  driverName: 'Ibrahim Kamal',
  vehicleId: 1,
  plateNumber: 'SD-1001',
  startedAt: '2026-12-06T19:59:08Z',
  endedAt: null,
  distanceKm: null,
  score: null,
  status: 'InProgress',
  eventCount: 0,
};

describe('TripsApi', () => {
  let api: TripsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(TripsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends the filters, sort and page as query parameters and leaves out empty ones', () => {
    api
      .list({
        driverId: 4,
        vehicleId: undefined,
        from: '2026-12-01',
        to: ' ',
        minScore: 0,
        status: 'Completed',
        sortBy: 'score',
        sortDirection: 'asc',
        page: 2,
        pageSize: 10,
      })
      .subscribe();

    const req = http.expectOne((r) => r.url === '/api/trips');
    expect(req.request.method).toBe('GET');
    const params = Object.fromEntries(
      req.request.params.keys().map((k) => [k, req.request.params.get(k)]),
    );
    expect(params).toEqual({
      driverId: '4',
      from: '2026-12-01',
      minScore: '0',
      status: 'Completed',
      sortBy: 'score',
      sortDirection: 'asc',
      page: '2',
      pageSize: '10',
    });
    req.flush({ items: [], page: 2, pageSize: 10, totalCount: 0, totalPages: 0 });
  });

  it('reads one trip with its events', () => {
    api.get(41).subscribe();
    const req = http.expectOne('/api/trips/41');
    expect(req.request.method).toBe('GET');
    req.flush({ ...trip, events: [] });
  });

  it('turns "no trip in progress" (204) into null', () => {
    let result: TripDto | null | undefined;
    api.current().subscribe((t) => (result = t));
    http.expectOne('/api/trips/current').flush(null, { status: 204, statusText: 'No Content' });
    expect(result).toBeNull();
  });

  it('starts a trip in the chosen vehicle', () => {
    api.start(3).subscribe();
    const req = http.expectOne('/api/trips');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ vehicleId: 3 });
    req.flush(trip);
  });

  it('ends a trip with the distance driven', () => {
    let result: TripDto | undefined;
    api.end(41, { distanceKm: 18.5 }).subscribe((t) => (result = t));
    const req = http.expectOne('/api/trips/41/end');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ distanceKm: 18.5 });
    req.flush({ ...trip, status: 'Completed', distanceKm: 18.5, score: 70 });
    expect(result?.score).toBe(70);
  });
});
