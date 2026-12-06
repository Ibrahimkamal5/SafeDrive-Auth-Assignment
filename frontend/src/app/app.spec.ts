import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { LIVE_HUB_CONNECTION_FACTORY } from './services/live-monitoring';
import { fakeHubConnectionFactory } from './testing/fake-hub-connection';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LIVE_HUB_CONNECTION_FACTORY, useValue: fakeHubConnectionFactory().factory },
      ],
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows a public page on its own when nobody is signed in', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-shell')).toBeNull();
    expect(element.querySelector('.public-page router-outlet')).toBeTruthy();
    expect(element.querySelector('app-toaster')).toBeTruthy();
    expect(element.querySelector('app-confirm-dialog')).toBeTruthy();
  });

  it('shows the page inside the app shell when signed in', async () => {
    localStorage.setItem(
      'safedrive.session',
      JSON.stringify({
        token: 't',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        user: {
          id: 3,
          fullName: 'Omar Saleh',
          email: 'driver1@safedrive.local',
          role: 'Driver',
          photoUrl: null,
          mustChangePassword: false,
        },
      }),
    );
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-shell router-outlet')).toBeTruthy();
  });
});
