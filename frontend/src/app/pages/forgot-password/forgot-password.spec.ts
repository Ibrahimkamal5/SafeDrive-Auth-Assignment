import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ForgotPassword } from './forgot-password';

describe('ForgotPassword', () => {
  let fixture: ComponentFixture<ForgotPassword>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPassword);
    http = TestBed.inject(HttpTestingController);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('shows one generic confirmation for the submitted address', async () => {
    expect(element.textContent).toContain('backend\\SafeDrive.API\\App_Data\\emails');

    const email = element.querySelector<HTMLInputElement>('#email')!;
    email.value = 'unknown@example.com';
    email.dispatchEvent(new Event('input'));
    element.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));

    const request = http.expectOne('/api/auth/forgot-password');
    expect(request.request.body).toEqual({ email: 'unknown@example.com' });
    request.flush({
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
    await fixture.whenStable();

    expect(element.textContent).toContain(
      'If an account exists for that email, a password reset link has been sent.',
    );
  });
});
