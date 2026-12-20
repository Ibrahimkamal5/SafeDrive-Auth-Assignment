import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { CoachingApi } from './coaching';

describe('CoachingApi', () => {
  let http: HttpTestingController;
  const endpoint = `${environment.apiBaseUrl}/api/coaching-sessions`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('gets sessions with filters and pagination', () => {
    TestBed.inject(CoachingApi)
      .list({
        page: 2,
        pageSize: 10,
        driverId: 7,
        status: 'Scheduled',
        sortBy: 'scheduledAt',
        sortDirection: 'asc',
      })
      .subscribe();

    const req = http.expectOne((r) => r.url === endpoint);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('driverId')).toBe('7');
    expect(req.request.params.get('status')).toBe('Scheduled');
    expect(req.request.params.get('sortBy')).toBe('scheduledAt');
    req.flush({
      items: [],
      page: 2,
      pageSize: 10,
      totalCount: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('creates a session', () => {
    const body = {
      driverId: 7,
      scheduledAt: '2027-01-10T10:00:00.000Z',
      topic: 'Safe following distance',
      eventIds: [12],
    };

    TestBed.inject(CoachingApi).create(body).subscribe();
    const req = http.expectOne(endpoint);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush({});
  });

  it('reschedules a session', () => {
    const body = { scheduledAt: '2027-01-11T10:00:00.000Z' };
    TestBed.inject(CoachingApi).reschedule(4, body).subscribe();
    const req = http.expectOne(`${endpoint}/4/reschedule`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush({});
  });

  it('completes a session with notes', () => {
    const body = { notes: 'Driver demonstrated improvement.' };
    TestBed.inject(CoachingApi).complete(4, body).subscribe();
    const req = http.expectOne(`${endpoint}/4/complete`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush({});
  });

  it('marks a session as missed without a body', () => {
    TestBed.inject(CoachingApi).markMissed(4).subscribe();
    const req = http.expectOne(`${endpoint}/4/mark-missed`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush({});
  });
});
