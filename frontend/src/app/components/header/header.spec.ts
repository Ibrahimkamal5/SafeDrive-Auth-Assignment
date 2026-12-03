import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Header } from './header';

const STORAGE_KEY = 'safedrive.session';

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  let element: HTMLElement;

  async function setup(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  beforeEach(() => localStorage.clear());

  it('should create', async () => {
    await setup();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows the logo and the brand name', async () => {
    await setup();
    expect(element.querySelector('img')?.getAttribute('src')).toBe('images/logo.svg');
    expect(element.querySelector('.navbar-brand')?.textContent).toContain('SafeDrive');
  });

  it('has a Home link', async () => {
    await setup();
    const link = element.querySelector('a.nav-link');
    expect(link?.textContent?.trim()).toBe('Home');
    expect(link?.getAttribute('href')).toBe('/');
  });

  it('offers "Sign in" when signed out', async () => {
    await setup();
    expect(element.querySelector('a[href="/login"]')?.textContent).toContain('Sign in');
  });

  it("shows the signed-in user's name, role and menu", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        token: 't',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        user: {
          id: 2,
          fullName: 'Lina Haddad',
          email: 'manager1@safedrive.local',
          role: 'SafetyManager',
          photoUrl: null,
          mustChangePassword: false,
        },
      }),
    );
    await setup();
    expect(element.querySelector('.user-name')?.textContent).toContain('Lina Haddad');
    expect(element.querySelector('.user-role')?.textContent).toContain('Safety Manager');
    expect(element.querySelector('.avatar-initials')?.textContent).toContain('LH');
    expect(element.querySelector('a[href="/change-password"]')).toBeTruthy();
    expect(element.textContent).toContain('Sign out');
    expect(element.querySelector('a[href="/login"]')).toBeNull();
  });

  function signIn(role: string, mustChangePassword = false): void {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        token: 't',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        user: {
          id: 9,
          fullName: 'Test User',
          email: 't@safedrive.local',
          role,
          photoUrl: null,
          mustChangePassword,
        },
      }),
    );
  }

  const linkTexts = () =>
    [...element.querySelectorAll('a.nav-link')].map((a) => a.textContent?.trim());

  it('shows a driver only the driver links', async () => {
    signIn('Driver');
    await setup();
    expect(linkTexts()).toEqual(['Home', 'My scorecard', 'My trip', 'Trips', 'Events', 'Coaching']);
    expect(element.querySelector('.manage-toggle')).toBeNull();
    expect(element.querySelector('a[href="/users"]')).toBeNull();
  });

  it('gives a Safety Manager the staff links and score rules', async () => {
    signIn('SafetyManager');
    await setup();
    expect(linkTexts()).toContain('Dashboard');
    expect(linkTexts()).not.toContain('My scorecard');
    expect(element.querySelector('a[href="/score-rules"]')).toBeTruthy();
    expect(element.querySelector('a[href="/users"]')).toBeNull();
  });

  it('gives the Admin the Manage menu', async () => {
    signIn('Admin');
    await setup();
    expect(element.querySelector('.manage-toggle')?.textContent).toContain('Manage');
    for (const path of ['/users', '/vehicles', '/score-rules', '/jobs']) {
      expect(element.querySelector(`a[href="${path}"]`), path).toBeTruthy();
    }
  });

  it('hides the app links until a temporary password is changed', async () => {
    signIn('Admin', true);
    await setup();
    expect(linkTexts()).toEqual(['Home']);
    expect(element.querySelector('.manage-toggle')).toBeNull();
    expect(element.querySelector('a[href="/profile"]')).toBeNull();
    expect(element.querySelector('a[href="/change-password"]')).toBeTruthy();
  });
});
