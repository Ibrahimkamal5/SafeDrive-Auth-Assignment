import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LIVE_HUB_CONNECTION_FACTORY } from '../../../services/live-monitoring';
import { fakeHubConnectionFactory } from '../../../testing/fake-hub-connection';
import { AppShell } from './app-shell';

const STORAGE_KEY = 'safedrive.session';

function signIn(role: string, fullName = 'Test User', mustChangePassword = false): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      token: 't',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      user: {
        id: 9,
        fullName,
        email: 'user@safedrive.local',
        role,
        photoUrl: null,
        mustChangePassword,
      },
    }),
  );
}

describe('AppShell', () => {
  let fixture: ComponentFixture<AppShell>;
  let element: HTMLElement;

  async function setup(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LIVE_HUB_CONNECTION_FACTORY, useValue: fakeHubConnectionFactory().factory },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppShell);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  const sectionLabels = () =>
    [...element.querySelectorAll('.section-label')].map((e) => e.textContent?.trim());
  const linkTexts = () =>
    [...element.querySelectorAll('a.nav-item')].map((a) => a.textContent?.trim());

  beforeEach(() => localStorage.clear());

  it('shows the logo and the brand name', async () => {
    signIn('Driver');
    await setup();
    expect(element.querySelector('.brand img')?.getAttribute('src')).toBe('images/logo.svg');
    expect(element.querySelector('.brand-name')?.textContent).toContain('SafeDrive');
  });

  it('shows a driver only the driver links, by section', async () => {
    signIn('Driver');
    await setup();
    expect(sectionLabels()).toEqual(['My driving', 'Account']);
    expect(linkTexts()).toEqual([
      'My scorecard',
      'Current trip',
      'My trips',
      'My events',
      'Coaching',
      'Leaderboard',
      'Profile',
      'Notifications',
    ]);
    expect(element.querySelector('.brand-tag')?.textContent).toContain('Driver portal');
    expect(element.querySelector('a[href="/users"]')).toBeNull();
    expect(element.querySelector('.top-status')).toBeNull();
  });

  it('gives a Safety Manager the staff links and score rules', async () => {
    signIn('SafetyManager');
    await setup();
    expect(linkTexts()).toContain('Dashboard');
    expect(linkTexts()).toContain('Live monitoring');
    expect(linkTexts()).not.toContain('My scorecard');
    expect(element.querySelector('a[href="/score-rules"]')).toBeTruthy();
    expect(element.querySelector('a[href="/users"]')).toBeNull();
  });

  it('gives the Admin the admin section', async () => {
    signIn('Admin');
    await setup();
    expect(sectionLabels()).toEqual(['Overview', 'Administration', 'Safety']);
    expect(element.querySelector('.brand-tag')?.textContent).toContain('Fleet safety platform');
    for (const path of ['/users', '/vehicles', '/score-rules', '/jobs']) {
      expect(element.querySelector(`a[href="${path}"]`), path).toBeTruthy();
    }
  });

  it('hides the links while the password must be changed', async () => {
    signIn('Admin', 'Test User', true);
    await setup();
    expect(linkTexts()).toEqual([]);
    expect(element.querySelector('a[href="/notifications"]')).toBeNull();
  });

  it("shows the user's name and role, and the menu on click", async () => {
    signIn('SafetyManager', 'Lina Haddad');
    await setup();
    expect(element.querySelector('.user-name')?.textContent).toContain('Lina Haddad');
    expect(element.querySelector('.user-role')?.textContent).toContain('Safety Manager');
    expect(element.querySelector('app-avatar .initials')?.textContent).toBe('LH');
    expect(element.querySelector('[role="menu"]')).toBeNull();

    element.querySelector<HTMLButtonElement>('.user-button')!.click();
    await fixture.whenStable();
    expect(element.querySelector('[role="menu"] a[href="/change-password"]')).toBeTruthy();
    expect(element.querySelector('[role="menu"]')?.textContent).toContain('Sign out');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(element.querySelector('[role="menu"]')).toBeNull();
  });

  it('opens and closes the navigation drawer', async () => {
    signIn('Driver');
    await setup();
    const toggle = element.querySelector<HTMLButtonElement>('.menu-toggle')!;
    toggle.click();
    await fixture.whenStable();
    expect(element.classList).toContain('drawer-open');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    element.querySelector<HTMLElement>('.drawer-backdrop')!.click();
    await fixture.whenStable();
    expect(element.classList).not.toContain('drawer-open');
  });

  it('signs out from the menu', async () => {
    signIn('Driver');
    await setup();
    element.querySelector<HTMLButtonElement>('.user-button')!.click();
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('.menu-item.danger')!.click();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  describe('live data (#82)', () => {
    const http = () => TestBed.inject(HttpTestingController);
    const JOB = {
      id: 'recalculate-scores',
      name: 'Recalculate driver scores',
      cron: '0 2 * * *',
      timeZone: 'Asia/Amman',
      lastRunAt: '2026-12-06T23:00:00Z',
      lastResult: 'Succeeded',
      nextRunAt: '2026-12-07T23:00:00Z',
    };

    async function flushStaff(
      unread: number,
      trips: number,
      disputes: number,
      lastResult = 'Succeeded',
    ) {
      http().expectOne('/api/notifications/unread-count').flush({ count: unread });
      http()
        .expectOne('/api/dashboard/activity')
        .flush({ tripsInProgress: trips, openDisputes: disputes });
      http()
        .expectOne('/api/admin/jobs')
        .flush([{ ...JOB, lastResult }]);
      await fixture.whenStable();
    }

    it('shows the trips in progress, open disputes, unread count and nightly job to a Safety Manager', async () => {
      signIn('SafetyManager');
      await setup();
      await flushStaff(4, 3, 5);
      expect(element.querySelector('.top-status')?.textContent?.trim()).toBe('3 trips in progress');
      expect(element.querySelector('a[href="/events"] .nav-count')?.textContent?.trim()).toBe('5');
      expect(element.querySelector('.bell-count')?.textContent?.trim()).toBe('4');
      expect(element.querySelector('.bell')?.getAttribute('aria-label')).toBe(
        'Notifications, 4 unread',
      );
      expect(element.querySelector('.side-card-title')?.textContent).toBe(
        'Recalculate driver scores',
      );
      expect(element.querySelector('.side-status')?.textContent?.trim()).toBe('Healthy');
      expect(element.querySelector('app-global-search')).toBeTruthy();
    });

    it('hides empty counts and reports a failed job', async () => {
      signIn('SafetyManager');
      await setup();
      await flushStaff(0, 0, 0, 'Failed');
      expect(element.querySelector('.top-status')?.textContent?.trim()).toBe(
        'No trips in progress',
      );
      expect(element.querySelector('.nav-count')).toBeNull();
      expect(element.querySelector('.bell-count')).toBeNull();
      expect(element.querySelector('.side-status.tone-danger')?.textContent?.trim()).toBe(
        'Last run failed',
      );
    });

    it('shows the Admin whether the API answers, and caps the badge at 9+', async () => {
      signIn('Admin');
      await setup();
      await flushStaff(12, 2, 0);
      expect(element.querySelector('.top-status')?.textContent?.trim()).toBe('API healthy');
      expect(element.querySelector('.bell-count')?.textContent?.trim()).toBe('9+');
    });

    it('shows a driver the trip in progress, or a way to start one', async () => {
      signIn('Driver');
      await setup();
      http().expectOne('/api/notifications/unread-count').flush({ count: 0 });
      http().expectOne('/api/trips/current').flush({
        id: 5,
        plateNumber: 'JO-1234',
        status: 'InProgress',
        startedAt: '2026-12-06T08:00:00Z',
      });
      await fixture.whenStable();
      expect(element.querySelector('a.side-card')?.getAttribute('href')).toBe('/my-trip');
      expect(element.querySelector('.side-card')?.textContent).toContain('JO-1234');
      expect(element.querySelector('.side-status')?.textContent).toContain('Trip in progress');
      expect(element.querySelector('app-global-search')).toBeTruthy();
    });

    it('shows no search and no cards while the password must be changed', async () => {
      signIn('Admin', 'Test User', true);
      await setup();
      expect(element.querySelector('app-global-search')).toBeNull();
      expect(element.querySelector('.side-card')).toBeNull();
      http().expectNone('/api/notifications/unread-count');
    });
  });

  it('switches between light and dark mode from the top bar (#83)', async () => {
    signIn('Driver');
    await setup();
    const toggle = element.querySelector<HTMLButtonElement>('.theme-toggle')!;
    const before = document.documentElement.getAttribute('data-theme');
    toggle.click();
    await fixture.whenStable();
    const after = document.documentElement.getAttribute('data-theme');
    expect(after).not.toBe(before);
    expect(toggle.getAttribute('aria-pressed')).toBe(String(after === 'dark'));
    expect(toggle.getAttribute('aria-label')).toBe(
      after === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
    );
    localStorage.removeItem('safedrive.theme');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-bs-theme');
  });
});
