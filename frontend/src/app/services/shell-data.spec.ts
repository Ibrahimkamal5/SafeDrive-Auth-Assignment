import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Role } from '../models/user.models';
import { FakeHubConnection, fakeHubConnectionFactory } from '../testing/fake-hub-connection';
import { Auth } from './auth';
import { LIVE_HUB_CONNECTION_FACTORY, NOTIFICATION_CREATED, TRIP_CHANGED } from './live-monitoring';
import { SHELL_REFRESH_MS, ShellData } from './shell-data';
import { ToastService } from './toast';

const STORAGE_KEY = 'safedrive.session';

function signIn(role: Role): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      token: 't',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      user: {
        id: 7,
        fullName: 'Test User',
        email: 't@safedrive.local',
        role,
        photoUrl: null,
        mustChangePassword: false,
      },
    }),
  );
}

const JOBS = [
  {
    id: 'mark-missed-sessions',
    name: 'Mark missed coaching sessions',
    cron: '30 2 * * *',
    timeZone: 'Asia/Amman',
    lastRunAt: null,
    lastResult: null,
    nextRunAt: '2026-12-07T23:30:00Z',
  },
  {
    id: 'recalculate-scores',
    name: 'Recalculate driver scores',
    cron: '0 2 * * *',
    timeZone: 'Asia/Amman',
    lastRunAt: '2026-12-06T23:00:00Z',
    lastResult: 'Succeeded',
    nextRunAt: '2026-12-07T23:00:00Z',
  },
];

describe('ShellData (#82)', () => {
  let http: HttpTestingController;
  let hubs: FakeHubConnection[];

  function setup(): ShellData {
    const fake = fakeHubConnectionFactory();
    hubs = fake.created;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LIVE_HUB_CONNECTION_FACTORY, useValue: fake.factory },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(ShellData);
    TestBed.tick();
    return service;
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('loads nothing while nobody is signed in', () => {
    const service = setup();
    http.expectNone(() => true);
    expect(service.unreadCount()).toBeNull();
  });

  it('loads the unread count, activity and jobs for staff', () => {
    signIn('SafetyManager');
    const service = setup();
    http.expectOne('/api/notifications/unread-count').flush({ count: 4 });
    http.expectOne('/api/dashboard/activity').flush({ tripsInProgress: 3, openDisputes: 5 });
    http.expectOne('/api/admin/jobs').flush(JOBS);
    http.expectNone('/api/trips/current');
    expect(service.unreadCount()).toBe(4);
    expect(service.activity()).toEqual({ tripsInProgress: 3, openDisputes: 5 });
    expect(service.nightlyJob()?.id).toBe('recalculate-scores');
    expect(service.apiHealthy()).toBe(true);
  });

  it('loads the trip in progress for a driver, and none on 204', () => {
    signIn('Driver');
    const service = setup();
    http.expectOne('/api/notifications/unread-count').flush({ count: 0 });
    http.expectNone('/api/dashboard/activity');
    http.expectOne('/api/trips/current').flush({
      id: 12,
      plateNumber: 'JO-1234',
      status: 'InProgress',
      startedAt: '2026-12-06T08:00:00Z',
    });
    expect(service.currentTrip()?.plateNumber).toBe('JO-1234');

    service.loadTrip();
    http.expectOne('/api/trips/current').flush(null, { status: 204, statusText: 'No Content' });
    expect(service.currentTrip()).toBeNull();
  });

  it('counts a pushed notification at once and offers to open it', () => {
    signIn('SafetyManager');
    const service = setup();
    http.expectOne('/api/notifications/unread-count').flush({ count: 1 });
    http.expectOne('/api/dashboard/activity').flush({ tripsInProgress: 0, openDisputes: 0 });
    http.expectOne('/api/admin/jobs').flush(JOBS);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    hubs[0].receive(NOTIFICATION_CREATED, {
      id: 9,
      title: 'Dispute submitted',
      message: 'm',
      link: '/events/41',
      isRead: false,
      createdAt: '2026-12-06T10:00:00Z',
    });

    expect(service.unreadCount()).toBe(2);
    http.expectOne('/api/dashboard/activity').flush({ tripsInProgress: 0, openDisputes: 1 });
    expect(service.activity()?.openDisputes).toBe(1);
    const toasts = TestBed.inject(ToastService);
    const toast = toasts.toasts()[0]!;
    expect(toast.message).toBe('Dispute submitted');
    toasts.runAction(toast.id);
    expect(navigate).toHaveBeenCalledWith('/events/41');
  });

  it('reloads the trips in progress at once when a trip starts or ends', () => {
    signIn('SafetyManager');
    const service = setup();
    http.expectOne('/api/notifications/unread-count').flush({ count: 0 });
    http.expectOne('/api/dashboard/activity').flush({ tripsInProgress: 0, openDisputes: 0 });
    http.expectOne('/api/admin/jobs').flush(JOBS);

    hubs[0].receive(TRIP_CHANGED, { tripId: 7, status: 'InProgress' });

    http.expectOne('/api/dashboard/activity').flush({ tripsInProgress: 1, openDisputes: 0 });
    expect(service.activity()?.tripsInProgress).toBe(1);
  });

  it('reports the API as unreachable and keeps the last values', () => {
    signIn('Admin');
    const service = setup();
    http.expectOne('/api/notifications/unread-count').flush({ count: 2 });
    http.expectOne('/api/dashboard/activity').flush({ tripsInProgress: 1, openDisputes: 0 });
    http.expectOne('/api/admin/jobs').flush(JOBS);

    service.loadUnread();
    http
      .expectOne('/api/notifications/unread-count')
      .error(new ProgressEvent('error'), { status: 0 });
    expect(service.apiHealthy()).toBe(false);
    expect(service.unreadCount()).toBe(2);
  });

  it('refreshes every minute and clears everything on sign-out', () => {
    vi.useFakeTimers();
    signIn('Driver');
    const service = setup();
    http.expectOne('/api/notifications/unread-count').flush({ count: 1 });
    http.expectOne('/api/trips/current').flush(null, { status: 204, statusText: 'No Content' });

    vi.advanceTimersByTime(SHELL_REFRESH_MS);
    http.expectOne('/api/notifications/unread-count').flush({ count: 3 });
    http.expectOne('/api/trips/current').flush(null, { status: 204, statusText: 'No Content' });
    expect(service.unreadCount()).toBe(3);

    TestBed.inject(Auth).logout();
    TestBed.tick();
    expect(service.unreadCount()).toBeNull();
    vi.advanceTimersByTime(SHELL_REFRESH_MS);
    http.expectNone('/api/notifications/unread-count');
  });
});
