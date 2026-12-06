import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppShell } from './components/layout/app-shell/app-shell';
import { ConfirmDialog } from './components/ui/confirm-dialog/confirm-dialog';
import { Toaster } from './components/ui/toaster/toaster';
import { Auth } from './services/auth';
import { LiveMonitoring } from './services/live-monitoring';
import { ThemeService } from './services/theme';

/**
 * Root component. A signed-in user sees every page inside the app shell (sidebar and top bar); the public pages
 * (start page, sign-in) are shown on their own. The toaster and the confirm dialog serve every page (#79).
 * Injecting LiveMonitoring here opens the live connection as soon as an Admin or Safety Manager signs in (FR-19).
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AppShell, Toaster, ConfirmDialog],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly auth = inject(Auth);
  private readonly liveMonitoring = inject(LiveMonitoring);
  /** Applies the light or dark theme on every page, the public ones included (#83). */
  private readonly theme = inject(ThemeService);
}
