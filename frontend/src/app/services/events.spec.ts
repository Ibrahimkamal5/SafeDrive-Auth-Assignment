
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';
import { EventsApi } from './events';

describe('EventsApi', () => {
  let http: HttpTestingController;
  const endpoint = `${environment.apiBaseUrl}/api/events`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('gets events with the supplied filters and pagination', () => {
    let result: unknown;

    TestBed.inject(EventsApi)
      .getEvents({
        page: 2,
        pageSize: 10,
        type: 'Speeding',
        severity: 'High',
        reviewStatus: 'Disputed',
        sortBy: 'occurredAt',
        sortDirection: 'asc',
      })
      .subscribe((response) => (result = response));

    const req = http.expectOne(
      (request) => request.url === endpoint,
    );

    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('pageSize')).toBe('10');
    expect(req.request.params.get('type')).toBe('Speeding');
    expect(req.request.params.get('severity')).toBe('High');
    expect(req.request.params.get('reviewStatus')).toBe('Disputed');
    expect(req.request.params.get('sortBy')).toBe('occurredAt');
    expect(req.request.params.get('sortDirection')).toBe('asc');

    req.flush({
      items: [],
      totalCount: 0,
      page: 2,
      pageSize: 10,
      totalPages: 0,
    });

    expect(result).toBeDefined();
  });

  it('does not send empty or undefined query parameters', () => {
    TestBed.inject(EventsApi)
      .getEvents({
        page: 1,
        pageSize: 10,
        type: undefined,
        severity: undefined,
        reviewStatus: undefined,
      })
      .subscribe();

    const req = http.expectOne(
      (request) => request.url === endpoint,
    );

    expect(req.request.params.has('type')).toBe(false);
    expect(req.request.params.has('severity')).toBe(false);
    expect(req.request.params.has('reviewStatus')).toBe(false);

    req.flush({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    });
  });

  it('marks an event as reviewed', () => {
    TestBed.inject(EventsApi)
      .markReviewed(12)
      .subscribe();

    const req = http.expectOne(
      `${endpoint}/12/mark-reviewed`,
    );

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();

    req.flush({});
  });

  it('submits a dispute with its reason', () => {
    const request = {
      reason: 'The recorded speed is incorrect.',
    };

    TestBed.inject(EventsApi)
      .submitDispute(12, request)
      .subscribe();

    const req = http.expectOne(
      `${endpoint}/12/dispute`,
    );

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);

    req.flush({});
  });

  it('accepts a dispute', () => {
    TestBed.inject(EventsApi)
      .acceptDispute(12)
      .subscribe();

    const req = http.expectOne(
      `${endpoint}/12/accept`,
    );

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();

    req.flush({});
  });

  it('dismisses a dispute with a review note', () => {
    const request = {
      note: 'The event was recorded incorrectly.',
    };

    TestBed.inject(EventsApi)
      .dismissDispute(12, request)
      .subscribe();

    const req = http.expectOne(
      `${endpoint}/12/dismiss`,
    );

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);

    req.flush({});
  });
});
