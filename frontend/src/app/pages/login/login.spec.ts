import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Login } from './login';

function loginResponse(mustChangePassword: boolean) {
  return {
    token: 't',
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user: {
      id: 1,
      fullName: 'Ashraf Awwad',
      email: 'admin@safedrive.local',
      role: 'Admin',
      photoUrl: null,
      mustChangePassword,
    },
  };
}

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let http: HttpTestingController;
  let router: Router;
  let element: HTMLElement;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function fill(email: string, password: string): void {
    const emailInput = element.querySelector<HTMLInputElement>('#email')!;
    const passwordInput = element.querySelector<HTMLInputElement>('#password')!;
    emailInput.value = email;
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = password;
    passwordInput.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    element.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
  }

  it('does not call the API while the form is invalid and shows the messages', async () => {
    fill('not-an-email', '');
    submit();
    await fixture.whenStable();
    expect(element.textContent).toContain('Enter a valid e-mail address.');
    expect(element.textContent).toContain('Enter your password.');
    http.expectNone('/api/auth/login');
  });

  it("signs in and opens the role's home page", async () => {
    fill('admin@safedrive.local', 'SafeDrive@123');
    submit();
    const req = http.expectOne('/api/auth/login');
    expect(req.request.body).toEqual({ email: 'admin@safedrive.local', password: 'SafeDrive@123' });
    req.flush(loginResponse(false));
    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });

  it('goes back to the requested page after an expired session', async () => {
    fixture.componentRef.setInput('reason', 'expired');
    fixture.componentRef.setInput('returnUrl', '/vehicles');
    await fixture.whenStable();
    expect(element.textContent).toContain('Your session has ended');

    fill('admin@safedrive.local', 'SafeDrive@123');
    submit();
    http.expectOne('/api/auth/login').flush(loginResponse(false));
    expect(router.navigateByUrl).toHaveBeenCalledWith('/vehicles');
  });

  it('sends a user with a temporary password to the change-password page', () => {
    fill('driver9@safedrive.local', 'Temp@1234');
    submit();
    http.expectOne('/api/auth/login').flush(loginResponse(true));
    expect(router.navigateByUrl).toHaveBeenCalledWith('/change-password');
  });

  it('shows the API message on a wrong password', async () => {
    fill('admin@safedrive.local', 'wrong');
    submit();
    http
      .expectOne('/api/auth/login')
      .flush(
        { title: 'Invalid e-mail or password.', status: 401 },
        { status: 401, statusText: 'Unauthorized' },
      );
    await fixture.whenStable();
    expect(element.querySelector('.alert-danger')?.textContent).toContain(
      'Invalid e-mail or password.',
    );
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('shows the locked-account message after three failed attempts', async () => {
    fill('driver1@safedrive.local', 'SafeDrive@123');
    submit();
    http.expectOne('/api/auth/login').flush(
      {
        title: 'Forbidden',
        status: 403,
        detail:
          'This account is locked after 3 incorrect password attempts. Please contact the administrator to unlock it.',
      },
      { status: 403, statusText: 'Forbidden' },
    );
    await fixture.whenStable();
    expect(element.querySelector('.alert-danger')?.textContent).toContain(
      'Please contact the administrator to unlock it.',
    );
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
