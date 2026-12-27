import {
  DestroyRef,
  Injectable,
  InjectionToken,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { HubConnectionBuilder, LogLevel, RetryContext } from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { LiveConnectionState, LiveEvent } from '../models/live-event.models';
import { NotificationItem } from '../models/shell.models';
import { Auth } from './auth';

/** The part of a SignalR HubConnection this service uses; tests replace it with a fake. */
export interface LiveHubConnection {
  start(): Promise<void>;
  stop(): Promise<void>;
  on(methodName: string, handler: (...args: never[]) => void): void;
  onreconnecting(callback: (error?: Error) => void): void;
  onreconnected(callback: (connectionId?: string) => void): void;
  onclose(callback: (error?: Error) => void): void;
}

export type LiveHubConnectionFactory = (
  url: string,
  accessToken: () => string,
) => LiveHubConnection;

/** Waits between automatic reconnect attempts: quick at first, then every 15 seconds, without giving up. */
export function reconnectDelay(previousRetryCount: number): number {
  const steps = [0, 2_000, 5_000, 10_000];
  return steps[previousRetryCount] ?? 15_000;
}

/** Builds the real connection: JWT as access token, automatic reconnect that never gives up. */
export const LIVE_HUB_CONNECTION_FACTORY = new InjectionToken<LiveHubConnectionFactory>(
  'LIVE_HUB_CONNECTION_FACTORY',
  {
    providedIn: 'root',
    factory: () => (url, accessToken) =>
      new HubConnectionBuilder()
        .withUrl(url, { accessTokenFactory: accessToken })
        .withAutomaticReconnect({
          nextRetryDelayInMilliseconds: (context: RetryContext) =>
            reconnectDelay(context.previousRetryCount),
        })
        .configureLogging(LogLevel.Warning)
        .build(),
  },
);

/** Hub URL (docs/API-CONTRACT.md); proxied to the API by proxy.conf.json during development. */
export const SAFETY_HUB_URL = `${environment.apiBaseUrl}/hubs/safety`;

/** Server-to-client method that carries one new driving event (sent to Admins and Safety Managers only). */
export const EVENT_RECEIVED = 'eventReceived';
/** Server → staff: a trip started or ended (`{ tripId, status }`). */
export const TRIP_CHANGED = 'tripChanged';

/** Server-to-client method that carries one new notification for the signed-in user (#81). */
export const NOTIFICATION_CREATED = 'notificationCreated';

/** Events kept in memory for the live list and the map; older ones drop off the end. */
export const MAX_LIVE_EVENTS = 200;

/** Wait before trying again when the first connection attempt fails (API not started yet, network down). */
export const START_RETRY_MS = 5_000;

/**
 * The live connection (FR-19, brief section 6.1; #81, #82). As soon as anybody signs in, the app connects to the
 * SignalR hub:
 * - every user receives their own new notifications (`notificationCreated`), published on `notifications$` for the
 *   bell and the toasts;
 * - Admins and Safety Managers also receive every saved driving event (`eventReceived`); the newest are kept, newest
 *   first, for the monitoring page. The server never sends driving events to drivers.
 * The connection reconnects by itself and its state drives the "Live / Reconnecting" badge. Signing out closes the
 * connection and forgets the events.
 */
@Injectable({ providedIn: 'root' })
export class LiveMonitoring {
  private readonly auth = inject(Auth);
  private readonly createConnection = inject(LIVE_HUB_CONNECTION_FACTORY);

  private connection: LiveHubConnection | null = null;
  private shouldRun = false;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly stateSignal = signal<LiveConnectionState>('offline');
  private readonly eventsSignal = signal<readonly LiveEvent[]>([]);

  /** offline, connecting, live or reconnecting. */
  readonly state = this.stateSignal.asReadonly();
  /** Received events, newest first. */
  readonly events = this.eventsSignal.asReadonly();
  readonly highSeverityCount = computed(() => this.events().filter((e) => e.isHighSeverity).length);
  readonly isLive = computed(() => this.state() === 'live');

  private readonly notificationSubject = new Subject<NotificationItem>();
  /** New notifications of the signed-in user, as the server saves them. */
  readonly notifications$ = this.notificationSubject.asObservable();

  private readonly tripChangeSubject = new Subject<void>();
  /** Admins and Safety Managers: a trip started or ended, so the count of trips in progress changed. */
  readonly tripChanges$ = this.tripChangeSubject.asObservable();

  constructor() {
    // Connect once signed in. Not while a temporary password must be changed: the hub would close the connection.
    effect(() => {
      const shouldConnect = this.auth.isLoggedIn() && !this.auth.mustChangePassword();
      untracked(() => (shouldConnect ? this.connect() : this.disconnect()));
    });

    inject(DestroyRef).onDestroy(() => this.disconnect());
  }

  /** Empties the live list (the connection stays open). */
  clear(): void {
    this.eventsSignal.set([]);
  }

  // ------------------------------------------------------------------ private

  private connect(): void {
    if (this.shouldRun) {
      return;
    }
    this.shouldRun = true;

    const connection = this.createConnection(SAFETY_HUB_URL, () => this.auth.token() ?? '');
    connection.on(EVENT_RECEIVED, ((event: LiveEvent) => this.add(event)) as (
      ...args: never[]
    ) => void);
    connection.on(NOTIFICATION_CREATED, ((notification: NotificationItem) =>
      this.notificationSubject.next(notification)) as (...args: never[]) => void);
    connection.on(TRIP_CHANGED, () => this.tripChangeSubject.next());
    connection.onreconnecting(() => this.stateSignal.set('reconnecting'));
    connection.onreconnected(() => this.stateSignal.set('live'));
    connection.onclose(() => {
      // Automatic reconnect has no more attempts to make (or the server closed the connection).
      if (this.shouldRun && this.connection === connection) {
        this.stateSignal.set('reconnecting');
        this.scheduleStart(connection);
      }
    });

    this.connection = connection;
    this.stateSignal.set('connecting');
    void this.start(connection);
  }

  private disconnect(): void {
    this.shouldRun = false;
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;

    const connection = this.connection;
    this.connection = null;
    this.stateSignal.set('offline');
    this.eventsSignal.set([]);
    if (connection) {
      void connection.stop().catch(() => undefined);
    }
  }

  private async start(connection: LiveHubConnection): Promise<void> {
    try {
      await connection.start();
      if (this.connection === connection) {
        this.stateSignal.set('live');
      }
    } catch {
      if (this.shouldRun && this.connection === connection) {
        this.stateSignal.set('reconnecting');
        this.scheduleStart(connection);
      }
    }
  }

  private scheduleStart(connection: LiveHubConnection): void {
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      if (this.shouldRun && this.connection === connection) {
        void this.start(connection);
      }
    }, START_RETRY_MS);
  }

  /** Newest first; an event received twice (after a reconnect) is kept once. */
  private add(event: LiveEvent): void {
    this.eventsSignal.update((events) =>
      [event, ...events.filter((e) => e.id !== event.id)].slice(0, MAX_LIVE_EVENTS),
    );
  }
}
