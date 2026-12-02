import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Auth } from '../services/auth';
import { authInterceptor } from './auth-interceptor';

const STORAGE_KEY = 'safedrive.session';

function signIn(): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      token: 'abc',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      user: {
        id: 3,
        fullName: 'Driver One',
        email: 'driver1@safedrive.local',
        role: 'Driver',
        photoUrl: null,
        mustChangePassword: false,
      },
    }),
  );
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
  });

  function setup(): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  }

  afterEach(() => backend.verify());

  it('adds the token to API requests', () => {
    signIn();
    setup();
    http.get('/api/profile').subscribe();
    expect(backend.expectOne('/api/profile').request.headers.get('Authorization')).toBe(
      'Bearer abc',
    );
  });

  it('never sends the token to other sites or to static files', () => {
    signIn();
    setup();
    http.get('https://example.com/api/x').subscribe();
    http.get('/images/logo.svg').subscribe();
    expect(
      backend.expectOne('https://example.com/api/x').request.headers.has('Authorization'),
    ).toBe(false);
    expect(backend.expectOne('/images/logo.svg').request.headers.has('Authorization')).toBe(false);
  });

  it('sends no header when signed out', () => {
    setup();
    http.get('/api/auth/me').subscribe({ error: () => {} });
    expect(backend.expectOne('/api/auth/me').request.headers.has('Authorization')).toBe(false);
  });

  it('ends the session on 401 and opens the login page', () => {
    signIn();
    setup();
    let status = 0;
    http.get('/api/profile').subscribe({ error: (e) => (status = e.status) });
    backend
      .expectOne('/api/profile')
      .flush({ title: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(TestBed.inject(Auth).isLoggedIn()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(
      ['/login'],
      expect.objectContaining({ queryParams: expect.objectContaining({ reason: 'expired' }) }),
    );
  });

  it('a wrong password at login (401 without a token) does not redirect', () => {
    setup();
    http.post('/api/auth/login', {}).subscribe({ error: () => {} });
    backend
      .expectOne('/api/auth/login')
      .flush({ title: 'Invalid e-mail or password.' }, { status: 401, statusText: 'Unauthorized' });
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('opens the change-password page on 403 "Password change required"', () => {
    signIn();
    setup();
    http.get('/api/vehicles').subscribe({ error: () => {} });
    backend
      .expectOne('/api/vehicles')
      .flush({ title: 'Password change required' }, { status: 403, statusText: 'Forbidden' });
    expect(router.navigate).toHaveBeenCalledWith(['/change-password']);
    expect(TestBed.inject(Auth).isLoggedIn()).toBe(true);
  });
});
