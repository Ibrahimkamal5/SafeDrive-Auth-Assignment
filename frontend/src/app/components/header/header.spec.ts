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
});
