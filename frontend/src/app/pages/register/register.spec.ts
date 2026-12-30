import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Register } from './register';

describe('Register', () => {
  let fixture: ComponentFixture<Register>;
  let http: HttpTestingController;
  let router: Router;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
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

  it('shows field validation without sending an invalid registration', async () => {
    fill('email', 'not-an-email');
    submit();
    await fixture.whenStable();

    expect(element.textContent).toContain('Enter a valid e-mail address.');
    expect(http.match('/api/auth/register')).toHaveLength(0);
  });

  it('creates a Driver account and navigates to login on success', async () => {
    fill('fullName', '  Sam Driver  ');
    fill('email', 'sam@example.com');
    fill('phoneNumber', '+962 790000000');
    fill('password', 'SafeDrive@123');
    fill('confirmPassword', 'SafeDrive@123');
    submit();

    const request = http.expectOne('/api/auth/register');
    expect(request.request.body).toEqual({
      fullName: 'Sam Driver',
      email: 'sam@example.com',
      phoneNumber: '+962 790000000',
      password: 'SafeDrive@123',
      confirmPassword: 'SafeDrive@123',
    });
    request.flush({
      id: 12,
      fullName: 'Sam Driver',
      email: 'sam@example.com',
      role: 'Driver',
      photoUrl: null,
      mustChangePassword: false,
    });
    await fixture.whenStable();

    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { registered: '1' } });
  });

  it('shows duplicate e-mail errors beside the e-mail field', async () => {
    fill('fullName', 'Sam Driver');
    fill('email', 'sam@example.com');
    fill('phoneNumber', '+962 790000000');
    fill('password', 'SafeDrive@123');
    fill('confirmPassword', 'SafeDrive@123');
    submit();
    http
      .expectOne('/api/auth/register')
      .flush(
        { title: 'Conflict', detail: 'A user with this email already exists.' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();

    expect(element.querySelector('#email')?.classList.contains('is-invalid')).toBe(true);
    expect(element.textContent).toContain('A user with this email already exists.');
  });
});
