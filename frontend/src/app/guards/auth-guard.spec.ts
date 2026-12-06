import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { Role } from '../models/user.models';
import { Auth } from '../services/auth';
import { LIVE_HUB_CONNECTION_FACTORY } from '../services/live-monitoring';
import { fakeHubConnectionFactory } from '../testing/fake-hub-connection';

const STORAGE_KEY = 'safedrive.session';

function signIn(role: Role, mustChangePassword = false): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      token: 'token',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      user: {
        id: 1,
        fullName: 'Test User',
        email: 'test@safedrive.local',
        role,
        photoUrl: null,
        mustChangePassword,
      },
    }),
  );
}

describe('Route guards (FR-04)', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  async function open(url: string): Promise<string> {
    await harness.navigateByUrl(url);
    return router.url;
  }

  async function setup(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        // The monitoring page connects to the live hub; tests never open a real connection.
        { provide: LIVE_HUB_CONNECTION_FACTORY, useValue: fakeHubConnectionFactory().factory },
      ],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => vi.useRealTimers());

  describe('signed out', () => {
    beforeEach(setup);

    it('sends a protected page to the login page with a return URL', async () => {
      expect(await open('/users')).toBe('/login?returnUrl=%2Fusers');
    });

    it('protects pages open to every role too', async () => {
      expect(await open('/trips/7')).toBe('/login?returnUrl=%2Ftrips%2F7');
    });

    it('keeps the public pages open', async () => {
      expect(await open('/')).toBe('/');
      expect(await open('/login')).toBe('/login');
    });

    it('shows "page not found" for an unknown URL instead of asking to sign in', async () => {
      expect(await open('/no-such-page')).toBe('/no-such-page');
      expect(harness.routeNativeElement?.textContent).toContain('Page not found');
    });
  });

  describe('Driver', () => {
    beforeEach(async () => {
      signIn('Driver');
      await setup();
    });

    it('opens driver and shared pages', async () => {
      expect(await open('/scorecard')).toBe('/scorecard');
      expect(harness.routeNativeElement?.textContent).toContain('My scorecard');
      expect(await open('/my-trip')).toBe('/my-trip');
      expect(await open('/trips')).toBe('/trips');
      expect(await open('/coaching')).toBe('/coaching');
    });

    it('is refused staff and Admin pages', async () => {
      expect(await open('/dashboard')).toBe('/forbidden');
      expect(harness.routeNativeElement?.textContent).toContain('Access denied');
      expect(await open('/drivers/3')).toBe('/forbidden');
      expect(await open('/users')).toBe('/forbidden');
      expect(await open('/score-rules')).toBe('/forbidden');
    });

    it('goes to its home page from the login page', async () => {
      expect(await open('/login')).toBe('/scorecard');
    });
  });

  describe('Safety Manager', () => {
    beforeEach(async () => {
      signIn('SafetyManager');
      await setup();
    });

    it('opens staff pages', async () => {
      expect(await open('/dashboard')).toBe('/dashboard');
      expect(await open('/monitoring')).toBe('/monitoring');
      expect(await open('/score-rules')).toBe('/score-rules');
    });

    it('is refused Admin-only and driver-only pages', async () => {
      expect(await open('/users')).toBe('/forbidden');
      expect(await open('/vehicles')).toBe('/forbidden');
      expect(await open('/jobs')).toBe('/forbidden');
      expect(await open('/scorecard')).toBe('/forbidden');
    });
  });

  describe('Admin', () => {
    beforeEach(async () => {
      signIn('Admin');
      await setup();
    });

    it('opens Admin and staff pages', async () => {
      for (const url of ['/users', '/vehicles', '/jobs', '/dashboard', '/drivers']) {
        expect(await open(url)).toBe(url);
      }
    });

    it('is refused driver-only pages', async () => {
      expect(await open('/my-trip')).toBe('/forbidden');
    });

    it('goes to its home page from the login page', async () => {
      expect(await open('/login')).toBe('/dashboard');
    });
  });

  it('sends a user with a temporary password to change it first', async () => {
    signIn('Driver', true);
    await setup();
    expect(await open('/scorecard')).toBe('/change-password');
    expect(await open('/change-password')).toBe('/change-password');
  });

  it('ends an expired session and asks to sign in again', async () => {
    signIn('Admin');
    await setup();
    const auth = TestBed.inject(Auth);
    expect(auth.isLoggedIn()).toBe(true);

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);

    expect(await open('/users')).toBe('/login?returnUrl=%2Fusers&reason=expired');
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
