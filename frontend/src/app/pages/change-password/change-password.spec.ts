import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ChangePassword } from './change-password';

const STORAGE_KEY = 'safedrive.session';

function session(mustChangePassword: boolean, token = 'old') {
  return {
    token,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user: {
      id: 9,
      fullName: 'New Driver',
      email: 'driver9@safedrive.local',
      role: 'Driver',
      photoUrl: null,
      mustChangePassword,
    },
  };
}

describe('ChangePassword', () => {
  let fixture: ComponentFixture<ChangePassword>;
  let http: HttpTestingController;
  let router: Router;
  let element: HTMLElement;

  async function setup(mustChangePassword: boolean): Promise<void> {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session(mustChangePassword)));
    await TestBed.configureTestingModule({
      imports: [ChangePassword],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(ChangePassword);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify());

  function type(id: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    element.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
  }

  it('explains why a user with a temporary password is here', async () => {
    await setup(true);
    expect(element.textContent).toContain('Replace the temporary password');
  });

  it('checks the password rule and the confirmation before calling the API', async () => {
    await setup(true);
    type('currentPassword', 'Temp@1234');
    type('newPassword', 'weak');
    type('confirmPassword', 'other');
    submit();
    await fixture.whenStable();
    const messages = Array.from(element.querySelectorAll('.invalid-feedback'))
      .map((e) => e.textContent ?? '')
      .join(' ');
    expect(messages).toContain('Use 8 to 100 characters');
    expect(messages).toContain('The two passwords do not match.');
    http.expectNone('/api/auth/change-password');
  });

  it("first login: saves the new token and opens the driver's home page", async () => {
    await setup(true);
    type('currentPassword', 'Temp@1234');
    type('newPassword', 'Driver@123');
    type('confirmPassword', 'Driver@123');
    submit();

    const req = http.expectOne('/api/auth/change-password');
    expect(req.request.body).toEqual({ currentPassword: 'Temp@1234', newPassword: 'Driver@123' });
    req.flush(session(false, 'new'));

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).token).toBe('new');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/scorecard');
  });

  it('voluntary change: stays on the page and confirms', async () => {
    await setup(false);
    type('currentPassword', 'Driver@123');
    type('newPassword', 'Driver@456');
    type('confirmPassword', 'Driver@456');
    submit();
    http.expectOne('/api/auth/change-password').flush(session(false, 'new'));
    await fixture.whenStable();
    expect(element.querySelector('.alert-success')?.textContent).toContain(
      'Your password was changed.',
    );
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('shows the API message when the current password is wrong', async () => {
    await setup(false);
    type('currentPassword', 'Wrong@123');
    type('newPassword', 'Driver@456');
    type('confirmPassword', 'Driver@456');
    submit();
    http
      .expectOne('/api/auth/change-password')
      .flush(
        { title: 'The current password is incorrect.', status: 400 },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    expect(element.querySelector('.alert-danger')?.textContent).toContain(
      'The current password is incorrect.',
    );
  });
});
