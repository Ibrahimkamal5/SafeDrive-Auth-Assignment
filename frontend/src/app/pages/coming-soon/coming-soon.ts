import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../components/ui/icon/icon';
import { Auth } from '../../services/auth';

/**
 * Placeholder for a protected page that is not built yet. The route, its guard and its sidebar link already
 * exist; the feature ticket replaces `loadComponent` in app.routes.ts with the real page.
 */
@Component({
  selector: 'app-coming-soon',
  imports: [RouterLink, Icon],
  templateUrl: './coming-soon.html',
  styleUrl: './coming-soon.css',
})
export class ComingSoon {
  protected readonly auth = inject(Auth);

  /** Route data, bound by the router (withComponentInputBinding). */
  readonly heading = input('This page');
  readonly ticket = input<string>();
}
