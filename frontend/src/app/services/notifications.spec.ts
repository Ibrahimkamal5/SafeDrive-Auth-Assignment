import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { environment } from '../../environments/environment';
import { NotificationsApi } from './notifications';

describe('NotificationsApi', () => {
  let http: HttpTestingController;
  const endpoint = `${environment.apiBaseUrl}/api/notifications`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('gets notifications with pagination and unread filter', () => {
    TestBed.inject(NotificationsApi).list({ page: 2, pageSize: 10, unreadOnly: true }).subscribe();

    const req = http.expectOne((request) => request.url === endpoint);

    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('pageSize')).toBe('10');
    expect(req.request.params.get('unreadOnly')).toBe('true');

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

  it('does not send undefined query parameters', () => {
    TestBed.inject(NotificationsApi).list({ page: 1 }).subscribe();

    const req = http.expectOne((request) => request.url === endpoint);

    expect(req.request.params.has('unreadOnly')).toBe(false);

    req.flush({
      items: [],
      page: 1,
      pageSize: 10,
      totalCount: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('marks one notification as read', () => {
    TestBed.inject(NotificationsApi).markRead(12).subscribe();

    const req = http.expectOne(`${endpoint}/12/read`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();

    req.flush(null);
  });

  it('marks all notifications as read', () => {
    TestBed.inject(NotificationsApi).markAllRead().subscribe();

    const req = http.expectOne(`${endpoint}/read-all`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();

    req.flush(null);
  });
});
