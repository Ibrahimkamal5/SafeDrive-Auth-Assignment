import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme';

describe('ThemeService (#83)', () => {
  let listeners: ((event: MediaQueryListEvent) => void)[];

  function mockSystem(dark: boolean): void {
    listeners = [];
    // The test DOM has no matchMedia: install a stand-in that reports the chosen system theme.
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) =>
        ({
          matches: dark,
          media: query,
          addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
            listeners.push(listener),
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    });
  }

  function create(): ThemeService {
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }

  const html = () => document.documentElement;

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
    localStorage.clear();
    html().removeAttribute('data-theme');
    html().removeAttribute('data-bs-theme');
  });

  it('follows the system setting on the first visit', () => {
    mockSystem(true);
    const service = create();
    expect(service.theme()).toBe('dark');
    expect(html().getAttribute('data-theme')).toBe('dark');
    expect(html().getAttribute('data-bs-theme')).toBe('dark');
  });

  it("uses the user's remembered choice over the system", () => {
    mockSystem(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(create().theme()).toBe('light');
  });

  it('toggles, applies and remembers the choice', () => {
    mockSystem(false);
    const service = create();
    expect(service.isDark()).toBe(false);
    service.toggle();
    TestBed.tick();
    expect(service.isDark()).toBe(true);
    expect(html().getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('changes with the system until the user picks a theme', () => {
    mockSystem(false);
    const service = create();
    listeners.forEach((l) => l({ matches: true } as MediaQueryListEvent));
    expect(service.theme()).toBe('dark');
    service.set('light');
    listeners.forEach((l) => l({ matches: true } as MediaQueryListEvent));
    expect(service.theme()).toBe('light');
  });
});
