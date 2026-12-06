import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EVENT_RECEIVED, LIVE_HUB_CONNECTION_FACTORY } from '../../services/live-monitoring';
import {
  FakeHubConnection,
  fakeHubConnectionFactory,
  liveEvent,
} from '../../testing/fake-hub-connection';
import { LiveMonitoring } from './live-monitoring';

describe('LiveMonitoring page (FR-19)', () => {
  let fixture: ComponentFixture<LiveMonitoring>;
  let element: HTMLElement;
  let connection: FakeHubConnection;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem(
      'safedrive.session',
      JSON.stringify({
        token: 'token',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        user: {
          id: 2,
          fullName: 'Anas Alnajjar',
          email: 'm@safedrive.local',
          role: 'SafetyManager',
          photoUrl: null,
          mustChangePassword: false,
        },
      }),
    );
    const fake = fakeHubConnectionFactory();
    await TestBed.configureTestingModule({
      imports: [LiveMonitoring],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LIVE_HUB_CONNECTION_FACTORY, useValue: fake.factory },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LiveMonitoring);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    connection = fake.created[0];
  });

  const items = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.event-item'));
  const text = (testId: string) =>
    element.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim();

  async function receive(...ids: Array<[number, boolean]>): Promise<void> {
    for (const [id, high] of ids) {
      connection.receive(
        EVENT_RECEIVED,
        liveEvent(
          id,
          high
            ? { severity: 'High', isHighSeverity: true, type: 'Speeding', driverId: id }
            : { driverId: 3 },
        ),
      );
    }
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('shows the Live badge once connected and waits for events', () => {
    expect(element.querySelector('[role="status"]')?.textContent).toContain('Live');
    expect(text('empty')).toContain('Waiting for driving events');
    expect(text('event-count')).toBe('0');
  });

  it('adds new events to the top of the list and highlights high severity', async () => {
    await receive([1, false], [2, true]);

    expect(items().length).toBe(2);
    expect(items()[0].textContent).toContain('Speeding');
    expect(items()[0].classList).toContain('event-high');
    expect(items()[1].textContent).toContain('Harsh braking');
    expect(items()[1].textContent).toContain('Ibrahim Kamal · JO-1234 · 62 km/h');
    expect(items()[1].classList).not.toContain('event-high');
  });

  it('counts events, high-severity events and drivers', async () => {
    await receive([1, false], [2, true], [3, false]);
    expect(text('event-count')).toBe('3');
    expect(text('high-count')).toBe('1');
    expect(text('driver-count')).toBe('2');
  });

  it('can show high-severity events only', async () => {
    await receive([1, false], [2, true]);
    const toggle = element.querySelector<HTMLInputElement>('#highOnly')!;
    toggle.click();
    await fixture.whenStable();
    expect(items().length).toBe(1);
    expect(items()[0].classList).toContain('event-high');
  });

  it('selects an event when it is clicked, and unselects it on a second click', async () => {
    await receive([1, false]);
    items()[0].click();
    await fixture.whenStable();
    expect(items()[0].getAttribute('aria-pressed')).toBe('true');
    items()[0].click();
    await fixture.whenStable();
    expect(items()[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('clears the list', async () => {
    await receive([1, false]);
    element.querySelector<HTMLButtonElement>('.card-header .btn')!.click();
    await fixture.whenStable();
    expect(items().length).toBe(0);
    expect(text('event-count')).toBe('0');
  });

  it('shows Reconnecting when the connection drops', async () => {
    connection.dropConnection();
    await fixture.whenStable();
    expect(element.querySelector('[role="status"]')?.textContent).toContain('Reconnecting');
  });
});
