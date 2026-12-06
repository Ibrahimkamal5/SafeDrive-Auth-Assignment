import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LIVE_HUB_CONNECTION_FACTORY } from '../../../services/live-monitoring';
import { fakeHubConnectionFactory } from '../../../testing/fake-hub-connection';
import { AppShell } from './app-shell';

const STORAGE_KEY = 'safedrive.session';

function signIn(role: string, fullName = 'Test User', mustChangePassword = false): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      token: 't',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      user: {
        id: 9,
        fullName,
        email: 'user@safedrive.local',
        role,
        photoUrl: null,
        mustChangePassword,
      },
    }),
  );
}

describe('AppShell', () => {
  let fixture: ComponentFixture<AppShell>;
  let element: HTMLElement;

  async function setup(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LIVE_HUB_CONNECTION_FACTORY, useValue: fakeHubConnectionFactory().factory },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppShell);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  const sectionLabels = () =>
    [...element.querySelectorAll('.section-label')].map((e) => e.textContent?.trim());
  const linkTexts = () =>
    [...element.querySelectorAll('a.nav-item')].map((a) => a.textContent?.trim());

  beforeEach(() => localStorage.clear());

  it('shows the logo and the brand name', async () => {
    signIn('Driver');
    await setup();
    expect(element.querySelector('.brand img')?.getAttribute('src')).toBe('images/logo.svg');
    expect(element.querySelector('.brand-name')?.textContent).toContain('SafeDrive');
  });

  it('shows a driver only the driver links, by section', async () => {
    signIn('Driver');
    await setup();
    expect(sectionLabels()).toEqual(['My driving', 'Account']);
    expect(linkTexts()).toEqual([
      'My scorecard',
      'Current trip',
      'My trips',
      'My events',
      'Coaching',
      'Profile',
      'Notifications',
    ]);
    expect(element.querySelector('.brand-tag')?.textContent).toContain('Driver portal');
    expect(element.querySelector('a[href="/users"]')).toBeNull();
    expect(element.querySelector('.live-status')).toBeNull();
  });

  it('gives a Safety Manager the staff links, score rules and the live status', async () => {
    signIn('SafetyManager');
    await setup();
    expect(linkTexts()).toContain('Dashboard');
    expect(linkTexts()).toContain('Live monitoring');
    expect(linkTexts()).not.toContain('My scorecard');
    expect(element.querySelector('a[href="/score-rules"]')).toBeTruthy();
    expect(element.querySelector('a[href="/users"]')).toBeNull();
    expect(element.querySelector('.live-status')).toBeTruthy();
  });

  it('gives the Admin the admin section', async () => {
    signIn('Admin');
    await setup();
    expect(sectionLabels()).toEqual(['Overview', 'Administration', 'Safety']);
    expect(element.querySelector('.brand-tag')?.textContent).toContain('Fleet safety platform');
    for (const path of ['/users', '/vehicles', '/score-rules', '/jobs']) {
      expect(element.querySelector(`a[href="${path}"]`), path).toBeTruthy();
    }
  });

  it('hides the links while the password must be changed', async () => {
    signIn('Admin', 'Test User', true);
    await setup();
    expect(linkTexts()).toEqual([]);
    expect(element.querySelector('a[href="/notifications"]')).toBeNull();
  });

  it("shows the user's name and role, and the menu on click", async () => {
    signIn('SafetyManager', 'Lina Haddad');
    await setup();
    expect(element.querySelector('.user-name')?.textContent).toContain('Lina Haddad');
    expect(element.querySelector('.user-role')?.textContent).toContain('Safety Manager');
    expect(element.querySelector('app-avatar .initials')?.textContent).toBe('LH');
    expect(element.querySelector('[role="menu"]')).toBeNull();

    element.querySelector<HTMLButtonElement>('.user-button')!.click();
    await fixture.whenStable();
    expect(element.querySelector('[role="menu"] a[href="/change-password"]')).toBeTruthy();
    expect(element.querySelector('[role="menu"]')?.textContent).toContain('Sign out');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(element.querySelector('[role="menu"]')).toBeNull();
  });

  it('opens and closes the navigation drawer', async () => {
    signIn('Driver');
    await setup();
    const toggle = element.querySelector<HTMLButtonElement>('.menu-toggle')!;
    toggle.click();
    await fixture.whenStable();
    expect(element.classList).toContain('drawer-open');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    element.querySelector<HTMLElement>('.drawer-backdrop')!.click();
    await fixture.whenStable();
    expect(element.classList).not.toContain('drawer-open');
  });

  it('signs out from the menu', async () => {
    signIn('Driver');
    await setup();
    element.querySelector<HTMLButtonElement>('.user-button')!.click();
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('.menu-item.danger')!.click();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
