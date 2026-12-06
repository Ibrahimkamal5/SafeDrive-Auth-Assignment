import { LiveEvent } from '../models/live-event.models';
import { LiveHubConnection, LiveHubConnectionFactory } from '../services/live-monitoring';

/** A SignalR connection stand-in for unit tests: the test decides when it connects, drops and receives events. */
export class FakeHubConnection implements LiveHubConnection {
  readonly handlers = new Map<string, (...args: unknown[]) => void>();
  startCalls = 0;
  stopped = false;
  failNextStart = false;

  private reconnecting?: (error?: Error) => void;
  private reconnected?: (connectionId?: string) => void;
  private closed?: (error?: Error) => void;

  constructor(
    readonly url: string,
    readonly accessToken: () => string,
  ) {}

  start(): Promise<void> {
    this.startCalls++;
    if (this.failNextStart) {
      this.failNextStart = false;
      return Promise.reject(new Error('Failed to connect'));
    }
    return Promise.resolve();
  }

  stop(): Promise<void> {
    this.stopped = true;
    return Promise.resolve();
  }

  on(methodName: string, handler: (...args: never[]) => void): void {
    this.handlers.set(methodName, handler as (...args: unknown[]) => void);
  }

  onreconnecting(callback: (error?: Error) => void): void {
    this.reconnecting = callback;
  }

  onreconnected(callback: (connectionId?: string) => void): void {
    this.reconnected = callback;
  }

  onclose(callback: (error?: Error) => void): void {
    this.closed = callback;
  }

  // ---- used by the tests to play the server's part

  receive(methodName: string, ...args: unknown[]): void {
    this.handlers.get(methodName)?.(...args);
  }

  dropConnection(): void {
    this.reconnecting?.(new Error('Connection lost'));
  }

  restoreConnection(): void {
    this.reconnected?.('connection-id');
  }

  close(): void {
    this.closed?.(new Error('Closed'));
  }
}

/** A connection factory that remembers every connection it created. */
export function fakeHubConnectionFactory(): {
  factory: LiveHubConnectionFactory;
  created: FakeHubConnection[];
} {
  const created: FakeHubConnection[] = [];
  return {
    created,
    factory: (url, accessToken) => {
      const connection = new FakeHubConnection(url, accessToken);
      created.push(connection);
      return connection;
    },
  };
}

/** A driving event as the hub sends it, with test defaults. */
export function liveEvent(id: number, overrides: Partial<LiveEvent> = {}): LiveEvent {
  return {
    id,
    tripId: 10,
    driverId: 3,
    driverName: 'Ibrahim Kamal',
    plateNumber: 'JO-1234',
    type: 'HarshBraking',
    severity: 'Medium',
    speedKmh: 62,
    latitude: 31.95,
    longitude: 35.91,
    occurredAt: '2026-12-06T10:15:00Z',
    isHighSeverity: false,
    ...overrides,
  };
}
