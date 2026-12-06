import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

/** Where the user's choice is kept in the browser. Nothing is sent to the API. */
export const THEME_STORAGE_KEY = 'safedrive.theme';

/**
 * Light / dark mode (#83). The first visit follows the operating system setting; once the user picks a theme with
 * the switch in the top bar, that choice is remembered in this browser and the system setting no longer changes it.
 * The theme is applied as data-theme (SafeDrive tokens) and data-bs-theme (Bootstrap) on <html>; a small script in
 * index.html applies the remembered theme before Angular starts, so the page never flashes white.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly media =
    this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)') ?? null;

  private readonly chosen = signal<Theme | null>(ThemeService.read());
  private readonly systemDark = signal(this.media?.matches ?? false);

  /** The theme in use. */
  readonly theme = computed<Theme>(() => this.chosen() ?? (this.systemDark() ? 'dark' : 'light'));
  readonly isDark = computed(() => this.theme() === 'dark');

  constructor() {
    effect(() => {
      const theme = this.theme();
      const root = this.document.documentElement;
      root.setAttribute('data-theme', theme);
      root.setAttribute('data-bs-theme', theme);
    });

    const onSystemChange = (event: MediaQueryListEvent) => this.systemDark.set(event.matches);
    this.media?.addEventListener?.('change', onSystemChange);
    inject(DestroyRef).onDestroy(() => this.media?.removeEventListener?.('change', onSystemChange));
  }

  toggle(): void {
    this.set(this.isDark() ? 'light' : 'dark');
  }

  set(theme: Theme): void {
    this.chosen.set(theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Storage can be blocked (private mode); the theme still applies for this visit.
    }
  }

  private static read(): Theme | null {
    try {
      const value = localStorage.getItem(THEME_STORAGE_KEY);
      return value === 'dark' || value === 'light' ? value : null;
    } catch {
      return null;
    }
  }
}
