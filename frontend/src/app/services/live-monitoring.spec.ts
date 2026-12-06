import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Role } from '../models/user.models';
import {
  FakeHubConnection,
  fakeHubConnectionFactory,
  liveEvent,
} from '../testing/fake-hub-connection';
import { Auth } from './auth';
import {
  EVENT_RECEIVED,
  LIVE_HUB_CONNECTION_FACTORY,
  NOTIFICATION_CREATED,
  LiveMonitoring,
  MAX_LIVE_EVENTS,
  SAFETY_HUB_URL,
  START_RETRY_MS,
  reconnectDelay,
} from './live-monitoring';

const STORAGE_KEY = 'safedrive.session';

function signIn(role: Role): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      token: `token-${role}`,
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

describe('LiveMonitoring (FR-19)', () => {
  let created: FakeHubConnection[];

  function setup(): LiveMonitoring {
    const fake = fakeHubConnectionFactory();
    created = fake.created;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LIVE_HUB_CONNECTION_FACTORY, useValue: fake.factory },
      ],
    });
    const service = TestBed.inject(LiveMonitoring);
    TestBed.tick();
    return service;
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => vi.useRealTimers());

  it('does not connect while nobody is signed in', () => {
    const service = setup();
    expect(created.length).toBe(0);
    expect(service.state()).toBe('offline');
  });

  it('connects a driver too, for their own notifications (#81)', () => {
    signIn('Driver');
    setup();
    expect(created.length).toBe(1);
  });

  it('does not connect while a temporary password must be changed', () => {
    signIn('SafetyManager');
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    session.user.mustChangePassword = true;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    setup();
    expect(created.length).toBe(0);
  });

  it('publishes each new notification on notifications$', async () => {
    signIn('Driver');
    const service = setup();
    const received: string[] = [];
    service.notifications$.subscribe((n) => received.push(n.title));
    created[0].receive(NOTIFICATION_CREATED, {
      id: 5,
      title: 'Dispute decided',
      message: 'Your dispute was accepted.',
      link: '/events/9',
      isRead: false,
      createdAt: '2026-12-06T10:00:00Z',
    });
    expect(received).toEqual(['Dispute decided']);
  });

  it('connects a Safety Manager to the safety hub with the JWT and goes live', async () => {
    signIn('SafetyManager');
    const service = setup();
    expect(created.length).toBe(1);
    expect(created[0].url).toBe(SAFETY_HUB_URL);
    expect(created[0].accessToken()).toBe('token-SafetyManager');
    expect(service.state()).toBe('connecting');
    await Promise.resolve();
    expect(service.state()).toBe('live');
  });

  it('connects an Admin too', () => {
    signIn('Admin');
    setup();
    expect(created.length).toBe(1);
  });

  it('adds new events to the top, keeps a repeated event once and counts high severity', async () => {
    signIn('SafetyManager');
    const service = setup();
    await Promise.resolve();

    created[0].receive(EVENT_RECEIVED, liveEvent(1));
    created[0].receive(EVENT_RECEIVED, liveEvent(2, { severity: 'High', isHighSeverity: true }));
    created[0].receive(EVENT_RECEIVED, liveEvent(1));

    expect(service.events().map((e) => e.id)).toEqual([1, 2]);
    expect(service.highSeverityCount()).toBe(1);
  });

  it(`keeps at most ${MAX_LIVE_EVENTS} events`, async () => {
    signIn('SafetyManager');
    const service = setup();
    await Promise.resolve();
    for (let id = 1; id <= MAX_LIVE_EVENTS + 5; id++) {
      created[0].receive(EVENT_RECEIVED, liveEvent(id));
    }
    expect(service.events().length).toBe(MAX_LIVE_EVENTS);
    expect(service.events()[0].id).toBe(MAX_LIVE_EVENTS + 5);
  });

  it('shows Reconnecting while the connection is lost and Live when it is back', async () => {
    signIn('SafetyManager');
    const service = setup();
    await Promise.resolve();

    created[0].dropConnection();
    expect(service.state()).toBe('reconnecting');
    created[0].restoreConnection();
    expect(service.state()).toBe('live');
  });

  it('keeps trying when the first connection fails', async () => {
    vi.useFakeTimers();
    signIn('SafetyManager');
    const fake = fakeHubConnectionFactory();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: LIVE_HUB_CONNECTION_FACTORY,
          useValue: (url: string, token: () => string) => {
            const connection = fake.factory(url, token) as FakeHubConnection;
            connection.failNextStart = true;
            return connection;
          },
        },
      ],
    });
    const service = TestBed.inject(LiveMonitoring);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
    expect(service.state()).toBe('reconnecting');

    await vi.advanceTimersByTimeAsync(START_RETRY_MS);
    expect(fake.created[0].startCalls).toBe(2);
    expect(service.state()).toBe('live');
  });

  it('starts again after automatic reconnect gives up', async () => {
    vi.useFakeTimers();
    signIn('SafetyManager');
    const service = setup();
    await vi.advanceTimersByTimeAsync(0);

    created[0].close();
    expect(service.state()).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(START_RETRY_MS);
    expect(created[0].startCalls).toBe(2);
    expect(service.state()).toBe('live');
  });

  it('closes the connection and forgets the events on sign-out', async () => {
    signIn('SafetyManager');
    const service = setup();
    await Promise.resolve();
    created[0].receive(EVENT_RECEIVED, liveEvent(1));

    TestBed.inject(Auth).logout();
    TestBed.tick();

    expect(created[0].stopped).toBe(true);
    expect(service.state()).toBe('offline');
    expect(service.events()).toEqual([]);
  });

  it('clear() empties the list but stays connected', async () => {
    signIn('SafetyManager');
    const service = setup();
    await Promise.resolve();
    created[0].receive(EVENT_RECEIVED, liveEvent(1));
    service.clear();
    expect(service.events()).toEqual([]);
    expect(service.state()).toBe('live');
  });

  it('waits a little longer between each reconnect attempt, then every 15 seconds', () => {
    expect([0, 1, 2, 3, 4, 9].map(reconnectDelay)).toEqual([
      0, 2_000, 5_000, 10_000, 15_000, 15_000,
    ]);
  });
});
