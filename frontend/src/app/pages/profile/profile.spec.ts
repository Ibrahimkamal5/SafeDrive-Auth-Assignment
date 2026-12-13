import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UserDto } from '../../models/user.models';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toast';
import { Profile } from './profile';

function me(overrides: Partial<UserDto> = {}): UserDto {
  return {
    id: 4,
    fullName: 'Ibrahim Kamal',
    email: 'driver1@safedrive.local',
    phoneNumber: '0790000004',
    role: 'Driver',
    photoUrl: null,
    licenceNumber: 'DL-100001',
    joinedAt: '2025-10-01T00:00:00Z',
    currentScore: 87.5,
    riskLevel: 'Low',
    isActive: true,
    mustChangePassword: false,
    isLocked: false,
    lockedAt: null,
    createdAt: '2026-11-20T08:00:00Z',
    ...overrides,
  };
}

describe('Profile page', () => {
  let fixture: ComponentFixture<Profile>;
  let http: HttpTestingController;
  let refreshUser: ReturnType<typeof vi.fn>;

  const element = () => fixture.nativeElement as HTMLElement;
  const input = (id: string) => element().querySelector(`#${id}`) as HTMLInputElement;
  const button = (text: string) =>
    Array.from(element().querySelectorAll('button')).find((b) =>
      b.textContent?.includes(text),
    ) as HTMLButtonElement;

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function type(id: string, value: string): void {
    input(id).value = value;
    input(id).dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  async function open(user: UserDto): Promise<void> {
    fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    http.expectOne('/api/profile').flush(user);
    await settle();
  }

  function selectFile(file: File): void {
    const picker = element().querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(picker, 'files', { value: [file], configurable: true });
    picker.dispatchEvent(new Event('change'));
  }

  beforeEach(() => {
    refreshUser = vi.fn(() => ({ subscribe: () => undefined }));
    TestBed.configureTestingModule({
      imports: [Profile],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { refreshUser } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shows the account, with the driver details for a driver', async () => {
    await open(me());
    expect(element().textContent).toContain('Ibrahim Kamal');
    expect(element().textContent).toContain('driver1@safedrive.local');
    expect(input('fullName').value).toBe('Ibrahim Kamal');
    expect(input('phoneNumber').value).toBe('0790000004');
    expect(input('email').readOnly).toBe(true);
    expect(input('role').value).toBe('Driver');
    expect(element().textContent).toContain('DL-100001');
    expect(element().textContent).toContain('October 1, 2025');
  });

  it('hides the driver details for other roles', async () => {
    await open(me({ role: 'SafetyManager', licenceNumber: null, joinedAt: null }));
    expect(input('role').value).toBe('Safety Manager');
    expect(element().textContent).not.toContain('Driver details');
  });

  it('keeps Save off until something changes', async () => {
    await open(me());
    expect(button('Save changes').disabled).toBe(true);
    type('fullName', 'Ibrahim K.');
    expect(button('Save changes').disabled).toBe(false);
    button('Cancel').click();
    fixture.detectChanges();
    expect(input('fullName').value).toBe('Ibrahim Kamal');
    expect(button('Save changes').disabled).toBe(true);
  });

  it('saves name and phone, then refreshes the header', async () => {
    const success = vi.spyOn(TestBed.inject(ToastService), 'success');
    await open(me());
    type('fullName', '  Ibrahim Kamal Saleh ');
    type('phoneNumber', '+962 79 000 0004');
    button('Save changes').click();
    await settle();

    const req = http.expectOne('/api/profile');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      fullName: 'Ibrahim Kamal Saleh',
      phoneNumber: '+962 79 000 0004',
    });
    req.flush(me({ fullName: 'Ibrahim Kamal Saleh', phoneNumber: '+962 79 000 0004' }));
    await settle();

    expect(success).toHaveBeenCalledWith('Your details were saved.');
    expect(refreshUser).toHaveBeenCalled();
    expect(element().querySelector('.identity-name')?.textContent).toContain('Ibrahim Kamal Saleh');
    expect(button('Save changes').disabled).toBe(true);
  });

  it('checks the fields before sending', async () => {
    await open(me());
    type('fullName', 'ab');
    type('phoneNumber', 'abc');
    button('Save changes').click();
    await settle();
    const messages = Array.from(element().querySelectorAll('.invalid-feedback')).map((e) =>
      e.textContent?.trim(),
    );
    expect(messages).toEqual([
      'Enter your full name (3 to 100 characters).',
      'Use 7 to 20 digits, optionally starting with +.',
    ]);
    http.expectNone('/api/profile');
  });

  it('shows an API validation message under its field', async () => {
    await open(me());
    type('phoneNumber', '0790000009');
    button('Save changes').click();
    await settle();
    http
      .expectOne('/api/profile')
      .flush(
        { errors: { PhoneNumber: ['Phone number must contain 7-20 digits.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();
    expect(input('phoneNumber').classList).toContain('is-invalid');
    expect(element().querySelector('.invalid-feedback')?.textContent).toContain(
      'Phone number must contain 7-20 digits.',
    );
  });

  it('uploads a photo and shows it', async () => {
    await open(me());
    expect(button('Upload photo')).toBeDefined();
    selectFile(new File([new Uint8Array(100)], 'me.png', { type: 'image/png' }));
    await settle();

    const req = http.expectOne('/api/profile/photo');
    expect(req.request.method).toBe('POST');
    req.flush(me({ photoUrl: '/uploads/users/new.png' }));
    await settle();

    expect(element().querySelector('.identity img')?.getAttribute('src')).toBe(
      '/uploads/users/new.png',
    );
    expect(button('Change photo')).toBeDefined();
    expect(refreshUser).toHaveBeenCalled();
  });

  it('refuses a file the API would not accept, without uploading', async () => {
    await open(me());
    selectFile(new File([new Uint8Array(100)], 'me.gif', { type: 'image/gif' }));
    await settle();
    expect(element().querySelector('.alert-danger')?.textContent).toContain(
      'Choose a JPG, PNG or WebP image.',
    );
    http.expectNone('/api/profile/photo');
  });

  it('removes the photo after confirming', async () => {
    const confirm = TestBed.inject(ConfirmService);
    await open(me({ photoUrl: '/uploads/users/old.png' }));
    button('Remove').click();
    await settle();
    expect(confirm.pending()?.title).toBe('Remove your photo?');
    confirm.answer(true);
    await settle();

    const req = http.expectOne('/api/profile/photo');
    expect(req.request.method).toBe('DELETE');
    req.flush(me({ photoUrl: null }));
    await settle();
    expect(button('Upload photo')).toBeDefined();
  });

  it('offers to try again when the profile cannot be loaded', async () => {
    fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    http.expectOne('/api/profile').flush(null, { status: 0, statusText: 'Unknown Error' });
    await settle();
    expect(element().textContent).toContain('Your profile could not be loaded');

    button('Try again').click();
    http.expectOne('/api/profile').flush(me());
    await settle();
    expect(input('fullName').value).toBe('Ibrahim Kamal');
  });
});
