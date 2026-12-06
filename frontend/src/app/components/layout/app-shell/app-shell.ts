import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { ACCESS, hasRole, navSectionsFor } from '../../../helpers/navigation';
import { ROLE_LABELS } from '../../../models/user.models';
import { Auth } from '../../../services/auth';
import { LiveMonitoring } from '../../../services/live-monitoring';
import { Avatar } from '../../ui/avatar/avatar';
import { Icon } from '../../ui/icon/icon';

/**
 * The layout of every page for a signed-in user (#79): the dark sidebar with the links of the user's role, the top
 * bar with the live status, notifications and the user menu, and the routed page in between.
 *
 * On narrow screens the sidebar becomes a drawer opened from the top bar. The links come from helpers/navigation.ts,
 * the same lists that protect the routes, so a role never sees a link to a page it may not open (FR-04).
 */
@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, Avatar, Icon],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
  host: {
    '[class.drawer-open]': 'drawerOpen()',
    '(document:keydown.escape)': 'closeMenus()',
  },
})
export class AppShell {
  protected readonly auth = inject(Auth);
  protected readonly live = inject(LiveMonitoring);

  /** The sidebar drawer on narrow screens. */
  protected readonly drawerOpen = signal(false);
  protected readonly userMenuOpen = signal(false);

  /** No links while the user must change the temporary password (FR-03): that page is the only one allowed. */
  protected readonly sections = computed(() =>
    this.auth.mustChangePassword() ? [] : navSectionsFor(this.auth.role()),
  );
  protected readonly isStaff = computed(() => hasRole(this.auth.role(), ACCESS.staff));
  protected readonly isDriver = computed(() => this.auth.role() === 'Driver');
  protected readonly roleLabel = computed(() => {
    const role = this.auth.role();
    return role ? ROLE_LABELS[role] : '';
  });

  protected readonly liveLabel = computed(() => {
    switch (this.live.state()) {
      case 'live':
        return 'Live';
      case 'connecting':
        return 'Connecting…';
      case 'reconnecting':
        return 'Reconnecting…';
      default:
        return 'Offline';
    }
  });

  constructor() {
    // Close the drawer and the menu after every navigation.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeMenus());
  }

  protected toggleDrawer(): void {
    this.drawerOpen.update((open) => !open);
  }

  protected toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  protected closeMenus(): void {
    this.drawerOpen.set(false);
    this.userMenuOpen.set(false);
  }

  protected logout(): void {
    this.closeMenus();
    this.auth.logout();
  }
}
