import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { FilterTab, FilterTabs } from '../../components/ui/filter-tabs/filter-tabs';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import type { PagedResult } from '../../models/api.models';
import type { NotificationItem } from '../../models/shell.models';
import { Auth } from '../../services/auth';
import { LiveMonitoring } from '../../services/live-monitoring';
import { NotificationsApi } from '../../services/notifications';
import { ShellData } from '../../services/shell-data';
import { ToastService } from '../../services/toast';

type LoadState = 'loading' | 'ready' | 'error';

const PAGE_SIZE = 10;

/**
 * Displays user notifications and supports reading and managing them.
 * Implements the notification requirements defined in FR-24.
 * A notification pushed by the server while the page is open appears at the top of the first page at once,
 * like the bell count (#127).
 */
@Component({
  selector: 'app-notifications',
  imports: [DatePipe, EmptyState, FilterTabs, Icon, PageHeader, Pagination, Panel, Skeleton],
  templateUrl: './notifications.html',
  styleUrl: './notifications.css',
})
export class Notifications implements OnInit {
  private readonly api = inject(NotificationsApi);
  private readonly shell = inject(ShellData);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly unreadCount = this.shell.unreadCount;

  protected readonly items = signal<NotificationItem[]>([]);
  protected readonly state = signal<LoadState>('loading');
  protected readonly errorMessage = signal('');
  protected readonly page = signal(1);
  protected readonly totalCount = signal(0);
  protected readonly totalPages = signal(1);
  protected readonly pageSize = PAGE_SIZE;

  protected readonly filter = signal<'all' | 'unread'>('all');
  protected readonly submittingId = signal<number | null>(null);
  protected readonly markingAll = signal(false);

  protected readonly filterTabs: readonly FilterTab[] = [
    { value: 'all', label: 'All notifications' },
    { value: 'unread', label: 'Unread' },
  ];

  constructor() {
    inject(LiveMonitoring)
      .notifications$.pipe(takeUntilDestroyed())
      .subscribe((notification) => this.addLive(notification));
  }

  /** Loads the first page once Angular has created the component. */
  ngOnInit(): void {
    this.loadNotifications();
  }

  protected loadNotifications(): void {
    this.state.set('loading');
    this.errorMessage.set('');

    this.api
      .list({
        page: this.page(),
        pageSize: PAGE_SIZE,
        unreadOnly: this.filter() === 'unread' ? true : undefined,
      })
      .subscribe({
        next: (result: PagedResult<NotificationItem>) => {
          if (result.items.length === 0 && this.page() > 1) {
            const previousPage = Math.min(this.page() - 1, Math.max(1, result.totalPages));

            this.page.set(previousPage);
            this.loadNotifications();
            return;
          }

          this.items.set(result.items);
          this.totalCount.set(result.totalCount);
          this.totalPages.set(Math.max(1, result.totalPages));
          this.page.set(result.page);
          this.state.set('ready');
        },
        error: (error: unknown) => {
          this.errorMessage.set(apiErrorMessage(error));
          this.state.set('error');
        },
      });
  }

  /**
   * A new notification is unread, so it belongs on the first page of both filters. Other pages only update the
   * total, so the list the user is reading does not move.
   */
  private addLive(notification: NotificationItem): void {
    if (this.items().some((item) => item.id === notification.id)) {
      return;
    }

    const total = this.totalCount() + 1;
    this.totalCount.set(total);
    this.totalPages.set(Math.max(1, Math.ceil(total / PAGE_SIZE)));

    if (this.page() === 1 && this.state() === 'ready') {
      this.items.update((items) => [notification, ...items].slice(0, PAGE_SIZE));
    }
  }

  protected setFilter(value: string): void {
    if (value !== 'all' && value !== 'unread') {
      return;
    }

    if (this.filter() === value) {
      return;
    }

    this.filter.set(value);
    this.page.set(1);
    this.loadNotifications();
  }

  protected changePage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) {
      return;
    }

    this.page.set(nextPage);
    this.loadNotifications();
  }

  protected markRead(item: NotificationItem): void {
    if (item.isRead || this.submittingId() !== null || this.markingAll()) {
      return;
    }

    this.submittingId.set(item.id);

    this.api.markRead(item.id).subscribe({
      next: () => {
        this.submittingId.set(null);
        this.toast.success('Notification marked as read.');
        this.shell.loadUnread();
        this.loadNotifications();
      },
      error: (error: unknown) => {
        this.submittingId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  protected markAllRead(): void {
    if (
      this.unreadCount() === null ||
      this.unreadCount() === 0 ||
      this.markingAll() ||
      this.submittingId() !== null
    ) {
      return;
    }

    this.markingAll.set(true);

    this.api.markAllRead().subscribe({
      next: () => {
        this.markingAll.set(false);
        this.toast.success('All notifications marked as read.');
        this.shell.loadUnread();
        this.page.set(1);
        this.loadNotifications();
      },
      error: (error: unknown) => {
        this.markingAll.set(false);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  /**
   * Only known internal API link patterns are accepted.
   * Unknown paths and external URLs are deliberately not passed to the router.
   */
  protected openNotification(item: NotificationItem): void {
    const destination = this.safeDestination(item.link);

    if (!destination) {
      if (!item.isRead) {
        this.markRead(item);
      }
      return;
    }

    if (item.isRead) {
      void this.router.navigateByUrl(destination);
      return;
    }

    if (this.submittingId() !== null || this.markingAll()) {
      return;
    }

    this.submittingId.set(item.id);

    this.api.markRead(item.id).subscribe({
      next: () => {
        this.submittingId.set(null);
        this.shell.loadUnread();
        this.loadNotifications();
        void this.router.navigateByUrl(destination);
      },
      error: (error: unknown) => {
        this.submittingId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  private safeDestination(link: string | null): string | null {
    if (!link || !link.startsWith('/') || link.startsWith('//')) {
      return null;
    }

    if (/^\/events\/\d+\/?$/.test(link)) {
      return '/events';
    }

    if (/^\/coaching-sessions(?:\/\d+)?\/?$/.test(link)) {
      return '/coaching';
    }

    if (/^\/users\/\d+\/?$/.test(link)) {
      return this.auth.role() === 'Admin' ? '/users?status=locked' : null;
    }

    if (/^\/drivers\/\d+\/?$/.test(link)) {
      const role = this.auth.role();
      return role === 'Admin' || role === 'SafetyManager' ? link : null;
    }

    return null;
  }
}
