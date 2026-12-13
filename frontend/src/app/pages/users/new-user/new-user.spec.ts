import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { PASSWORD_PATTERN } from '../../../helpers/validators';
import { ToastService } from '../../../services/toast';
import { NewUser } from './new-user';

@Component({ template: 'users' })
class UsersStub {}

describe('NewUser', () => {
  let fixture: ComponentFixture<NewUser>;
  let http: HttpTestingController;
  let router: Router;

  const element = () => fixture.nativeElement as HTMLElement;
  const input = (id: string) => element().querySelector(`#${id}`) as HTMLInputElement;
  const feedback = () =>
    Array.from(element().querySelectorAll('.invalid-feedback')).map((e) => e.textContent?.trim());

  function type(id: string, value: string): void {
    const field = input(id);
    field.value = value;
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
  }

  async function submit(): Promise<void> {
    (element().querySelector('button[type=submit]') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function fillValidDriver(): void {
    type('fullName', '  Omar Khalil ');
    type('email', 'omar@safedrive.local');
    type('phoneNumber', '0791234567');
    type('temporaryPassword', 'Temp@1234');
    type('licenceNumber', ' dl-555 ');
    type('joinedAt', '2025-03-01');
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [NewUser],
      providers: [
        provideRouter([{ path: 'users', component: UsersStub }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    fixture = TestBed.createComponent(NewUser);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('shows the rules under every empty required field and sends nothing', async () => {
    await submit();
    expect(feedback()).toEqual([
      'Enter the full name (3 to 100 characters).',
      'Enter a valid e-mail address.',
      'Use 7 to 20 digits, optionally starting with +.',
      expect.stringContaining('Use 8 to 100 characters'),
    ]);
    http.expectNone('/api/users');
  });

  it('creates a driver, then opens the list filtered to the new account', async () => {
    const success = vi.spyOn(TestBed.inject(ToastService), 'success');
    const navigate = vi.spyOn(router, 'navigate');
    fillValidDriver();
    await submit();

    const req = http.expectOne('/api/users');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      fullName: 'Omar Khalil',
      email: 'omar@safedrive.local',
      phoneNumber: '0791234567',
      role: 'Driver',
      temporaryPassword: 'Temp@1234',
      licenceNumber: 'dl-555',
      joinedAt: '2025-03-01',
    });
    req.flush(
      { id: 9, fullName: 'Omar Khalil', email: 'omar@safedrive.local' },
      { status: 201, statusText: 'Created' },
    );
    await fixture.whenStable();

    expect(success).toHaveBeenCalledWith(
      expect.stringContaining('Account created for Omar Khalil'),
    );
    expect(navigate).toHaveBeenCalledWith(['/users'], {
      queryParams: { search: 'omar@safedrive.local' },
    });
  });

  it('asks for licence number and join date only for drivers', async () => {
    expect(input('licenceNumber')).not.toBeNull();
    type('role', 'SafetyManager');
    fixture.detectChanges();
    expect(input('licenceNumber')).toBeNull();
    expect(input('joinedAt')).toBeNull();

    fillValidDriverWithoutDriverFields();
    await submit();
    const req = http.expectOne('/api/users');
    expect(req.request.body.role).toBe('SafetyManager');
    expect('licenceNumber' in req.request.body).toBe(false);
    expect('joinedAt' in req.request.body).toBe(false);
    req.flush({ id: 10, fullName: 'Hala Saleh', email: 'hala@safedrive.local' });

    function fillValidDriverWithoutDriverFields(): void {
      type('fullName', 'Hala Saleh');
      type('email', 'hala@safedrive.local');
      type('phoneNumber', '+962 79 111 2233');
      type('temporaryPassword', 'Temp@1234');
    }
  });

  it('refuses a join date in the future', async () => {
    fillValidDriver();
    type('joinedAt', '2999-01-01');
    await submit();
    expect(feedback()).toContain('The join date cannot be in the future.');
    http.expectNone('/api/users');
  });

  it('generates a temporary password that meets the rule and shows it', () => {
    (
      Array.from(element().querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Generate'),
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(PASSWORD_PATTERN.test(input('temporaryPassword').value)).toBe(true);
    expect(input('temporaryPassword').type).toBe('text');
  });

  it('puts a used e-mail (409) under the e-mail field', async () => {
    fillValidDriver();
    await submit();
    http
      .expectOne('/api/users')
      .flush(
        { title: 'Conflict', detail: 'A user with this email already exists.' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(input('email').classList).toContain('is-invalid');
    expect(feedback()).toEqual(['A user with this email already exists.']);
    expect(element().querySelector('.alert-danger')).toBeNull();
  });

  it('puts a used licence number (409) under the licence field', async () => {
    fillValidDriver();
    await submit();
    http
      .expectOne('/api/users')
      .flush(
        { title: 'Conflict', detail: 'A driver with this licence number already exists.' },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(input('licenceNumber').classList).toContain('is-invalid');
  });

  it('puts each API validation message under its field', async () => {
    fillValidDriver();
    await submit();
    http.expectOne('/api/users').flush(
      {
        errors: {
          PhoneNumber: ['Phone number must contain 7-20 digits, optionally starting with +.'],
        },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(input('phoneNumber').classList).toContain('is-invalid');
    expect(feedback()).toEqual([
      'Phone number must contain 7-20 digits, optionally starting with +.',
    ]);
  });

  it('shows other errors above the form', async () => {
    fillValidDriver();
    await submit();
    http.expectOne('/api/users').flush(null, { status: 0, statusText: 'Unknown Error' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element().querySelector('.alert-danger')?.textContent).toContain(
      'Cannot reach the server',
    );
  });
});
