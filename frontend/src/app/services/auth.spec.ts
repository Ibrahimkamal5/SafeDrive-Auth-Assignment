import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LoginResponse } from '../models/auth.models';
import { Auth } from './auth';

const STORAGE_KEY = 'safedrive.session';

function response(
  overrides: Partial<LoginResponse> = {},
  mustChangePassword = false,
): LoginResponse {
  return {
    token: 'token-1',
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user: {
      id: 1,
      fullName: 'Ashraf Awwad',
      email: 'admin@safedrive.local',
      role: 'Admin',
      photoUrl: null,
      mustChangePassword,
    },
    ...overrides,
  };
}

describe('Auth', () => {
  let http: HttpTestingController;

  function setup(): Auth {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(Auth);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http?.verify());

  it('starts signed out', () => {
    const auth = setup();
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.token()).toBeNull();
  });

  it('logs in, keeps the session and exposes the user', () => {
    const auth = setup();
    let name = '';
    auth
      .login({ email: 'admin@safedrive.local', password: 'x' })
      .subscribe((user) => (name = user.fullName));

    const req = http.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush(response());

    expect(name).toBe('Ashraf Awwad');
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.role()).toBe('Admin');
    expect(auth.token()).toBe('token-1');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).token).toBe('token-1');
  });

  it('restores a saved session after a page refresh', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(response()));
    const auth = setup();
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.user()?.email).toBe('admin@safedrive.local');
  });

  it('ignores and removes an expired saved session', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(response({ expiresAt: new Date(Date.now() - 1000).toISOString() })),
    );
    const auth = setup();
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('replaces the token after a password change', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(response({}, true)));
    const auth = setup();
    expect(auth.mustChangePassword()).toBe(true);

    auth.changePassword({ currentPassword: 'Temp@1234', newPassword: 'New@12345' }).subscribe();
    http.expectOne('/api/auth/change-password').flush(response({ token: 'token-2' }, false));

    expect(auth.token()).toBe('token-2');
    expect(auth.mustChangePassword()).toBe(false);
  });

  it('logs out: clears the session and opens the login page', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(response()));
    const auth = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    auth.logout();

    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: {} });

    // The API removes the HttpOnly Hangfire cookie the browser may still hold.
    const req = http.expectOne('/api/auth/logout');
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('does not call the API when the session simply expires', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(response()));
    const auth = setup();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    auth.logout('expired');

    http.expectNone('/api/auth/logout');
  });

  it('logs out by itself when the token expires', () => {
    vi.useFakeTimers();
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(response({ expiresAt: new Date(Date.now() + 5000).toISOString() })),
      );
      const auth = setup();
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

      vi.advanceTimersByTime(5001);

      expect(auth.isLoggedIn()).toBe(false);
      expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'expired' } });
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns the role's home page after login", () => {
    const auth = setup();
    expect(auth.homeUrl()).toBe('/');
    auth.login({ email: 'admin@safedrive.local', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush(response());
    expect(auth.homeUrl()).toBe('/dashboard');
  });

  it('hasValidSession clears an expired session without navigating', () => {
    const auth = setup();
    auth.login({ email: 'admin@safedrive.local', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush(response());
    expect(auth.hasValidSession()).toBe(true);

    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate');
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
      expect(auth.hasValidSession()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });
});
