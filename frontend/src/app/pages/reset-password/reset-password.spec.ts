import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { convertToParamMap } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { ResetPassword } from './reset-password';

describe('ResetPassword', () => {
  let fixture: ComponentFixture<ResetPassword>;
  let http: HttpTestingController;
  let router: Router;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResetPassword],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap({ token: 'single-use-token' }) },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResetPassword);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function fill(id: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    element.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
  }

  it('blocks mismatched passwords before contacting the API', async () => {
    fill('password', 'SafeDrive@123');
    fill('confirmPassword', 'Different@123');
    submit();
    await fixture.whenStable();

    expect(element.textContent).toContain('Passwords do not match.');
    http.expectNone('/api/auth/reset-password');
  });

  it('consumes the reset token and returns to login on success', async () => {
    fill('password', 'SafeDrive@123');
    fill('confirmPassword', 'SafeDrive@123');
    submit();

    const request = http.expectOne('/api/auth/reset-password');
    expect(request.request.body).toEqual({
      token: 'single-use-token',
      password: 'SafeDrive@123',
      confirmPassword: 'SafeDrive@123',
    });
    request.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { reason: 'reset' } });
  });

  it('explains when the reset link is expired or has already been used', async () => {
    fill('password', 'SafeDrive@123');
    fill('confirmPassword', 'SafeDrive@123');
    submit();
    http
      .expectOne('/api/auth/reset-password')
      .flush(
        { title: 'Bad request', detail: 'This password reset link is invalid or has expired.' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();

    expect(element.textContent).toContain('This password reset link is invalid or has expired.');
  });
});
