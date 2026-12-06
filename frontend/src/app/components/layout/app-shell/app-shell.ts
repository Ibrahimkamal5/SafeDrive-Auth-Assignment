import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { ACCESS, hasRole, navSectionsFor } from '../../../helpers/navigation';
import { ROLE_LABELS } from '../../../models/user.models';
import { Auth } from '../../../services/auth';
import { ShellData } from '../../../services/shell-data';
import { ThemeService } from '../../../services/theme';
import { Avatar } from '../../ui/avatar/avatar';
import { Icon } from '../../ui/icon/icon';
import { GlobalSearch } from '../global-search/global-search';

/** How the sidebar card describes the last run of the nightly job. */
const JOB_STATES: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  Succeeded: { label: 'Healthy', tone: 'success' },
  Failed: { label: 'Last run failed', tone: 'danger' },
  Processing: { label: 'Running now', tone: 'warning' },
  Enqueued: { label: 'Starting', tone: 'warning' },
};

/**
 * The layout of every page for a signed-in user (#79, #82): the dark sidebar with the links of the user's role and a
 * status card, the top bar with the search, a status line, the notification bell and the user menu, and the routed
 * page in between. Every number comes from the API through ShellData; nothing is fixed in the page.
 *
 * On narrow screens the sidebar becomes a drawer opened from the top bar. The links come from helpers/navigation.ts,
 * the same lists that protect the routes, so a role never sees a link to a page it may not open (FR-04).
 */
@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, Avatar, Icon, GlobalSearch, DatePipe],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
  host: {
    '[class.drawer-open]': 'drawerOpen()',
    '(document:keydown.escape)': 'closeMenus()',
  },
})
export class AppShell {
  protected readonly auth = inject(Auth);
  protected readonly shell = inject(ShellData);
  protected readonly theme = inject(ThemeService);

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

  protected readonly isAdmin = computed(() => this.auth.role() === 'Admin');

  /** "9+" above nine, nothing when there is no unread notification. */
  protected readonly unreadBadge = computed(() => {
    const count = this.shell.unreadCount() ?? 0;
    return count > 9 ? '9+' : count > 0 ? String(count) : '';
  });

  protected readonly bellLabel = computed(() => {
    const count = this.shell.unreadCount() ?? 0;
    return count ? `Notifications, ${count} unread` : 'Notifications';
  });

  /** Top bar status: the API state for the Admin, trips in progress for the Safety Manager. */
  protected readonly status = computed<{
    text: string;
    tone: 'success' | 'danger' | 'neutral';
  } | null>(() => {
    if (this.isAdmin()) {
      const healthy = this.shell.apiHealthy();
      if (healthy === null) {
        return null;
      }
      return healthy
        ? { text: 'API healthy', tone: 'success' }
        : { text: 'API unreachable', tone: 'danger' };
    }
    const activity = this.shell.activity();
    if (!this.isStaff() || !activity) {
      return null;
    }
    const trips = activity.tripsInProgress;
    return trips
      ? { text: `${trips} trip${trips === 1 ? '' : 's'} in progress`, tone: 'success' }
      : { text: 'No trips in progress', tone: 'neutral' };
  });

  protected readonly openDisputes = computed(() => this.shell.activity()?.openDisputes ?? 0);

  protected readonly jobState = computed(() => {
    const job = this.shell.nightlyJob();
    if (!job) {
      return null;
    }
    const state = job.lastResult ? JOB_STATES[job.lastResult] : undefined;
    return {
      job,
      label:
        state?.label ??
        (job.lastRunAt ? (job.lastResult ?? 'Unknown') : 'Waiting for the first run'),
      tone: state?.tone ?? 'neutral',
    };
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
