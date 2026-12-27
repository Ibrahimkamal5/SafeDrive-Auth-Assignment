import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { ACCESS, hasRole } from '../helpers/navigation';
import { DashboardActivity, RecurringJobStatus, TripSummary } from '../models/shell.models';
import { Auth } from './auth';
import { LiveMonitoring } from './live-monitoring';
import { ToastService } from './toast';

/** How often the shell refreshes its counts while the user is signed in. */
export const SHELL_REFRESH_MS = 60_000;

/** The nightly score job: the job shown on the sidebar card. */
export const NIGHTLY_JOB_ID = 'recalculate-scores';

/**
 * Live data of the app shell (#82), read from the API (#81) and kept in signals:
 * - every role: the unread count of the bell, raised at once when the server pushes a new notification (a toast
 *   with a "View" button appears too);
 * - Admin and Safety Manager: trips in progress, open disputes and the nightly score job;
 * - Admin: whether the API answers ("API healthy");
 * - Driver: the trip in progress, if any.
 * Values load on sign-in and refresh every minute; signing out clears them. A failed call keeps the last value.
 * Staff also reload the activity when the server pushes that a trip started or ended, so the count of trips in
 * progress does not wait for the next refresh.
 */
@Injectable({ providedIn: 'root' })
export class ShellData {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly base = `${environment.apiBaseUrl}/api`;
  private timer: ReturnType<typeof setInterval> | undefined;

  private readonly unread = signal<number | null>(null);
  private readonly activitySignal = signal<DashboardActivity | null>(null);
  private readonly jobs = signal<readonly RecurringJobStatus[]>([]);
  private readonly trip = signal<TripSummary | null>(null);
  private readonly healthy = signal<boolean | null>(null);

  readonly unreadCount = this.unread.asReadonly();
  readonly activity = this.activitySignal.asReadonly();
  readonly currentTrip = this.trip.asReadonly();
  /** True after a successful call, false when the API could not be reached; null before the first call. */
  readonly apiHealthy = this.healthy.asReadonly();
  readonly nightlyJob = computed(
    () => this.jobs().find((j) => j.id === NIGHTLY_JOB_ID) ?? this.jobs()[0] ?? null,
  );

  private readonly active = computed(
    () => this.auth.isLoggedIn() && !this.auth.mustChangePassword(),
  );
  private readonly isStaff = computed(() => hasRole(this.auth.role(), ACCESS.staff));
  private readonly isDriver = computed(() => this.auth.role() === 'Driver');

  constructor() {
    effect(() => {
      const active = this.active();
      untracked(() => (active ? this.start() : this.stop()));
    });

    const live = inject(LiveMonitoring);
    live.notifications$.pipe(takeUntilDestroyed()).subscribe((notification) => {
      this.unread.update((count) => (count ?? 0) + 1);
      const link = notification.link;
      this.toast.info(
        notification.title,
        link ? { label: 'View', run: () => void this.router.navigateByUrl(link) } : undefined,
      );
      if (this.isStaff()) {
        this.loadActivity(); // a new dispute changes the open disputes count
      }
    });

    live.tripChanges$.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.active() && this.isStaff()) {
        this.loadActivity();
      }
    });

    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /** Reloads everything the shell shows; pages call it after changing data (a trip ended, notifications read). */
  refresh(): void {
    if (!this.active()) {
      return;
    }
    this.loadUnread();
    if (this.isStaff()) {
      this.loadActivity();
      this.loadJobs();
    }
    if (this.isDriver()) {
      this.loadTrip();
    }
  }

  /** Reloads the unread count, for example after the notifications page marks some as read. */
  loadUnread(): void {
    this.http.get<{ count: number }>(`${this.base}/notifications/unread-count`).subscribe({
      next: (result) => {
        this.unread.set(result.count);
        this.healthy.set(true);
      },
      error: (error: HttpErrorResponse) => this.onError(error),
    });
  }

  /** Reloads the trip in progress of the driver (204 = none). */
  loadTrip(): void {
    this.http.get<TripSummary | null>(`${this.base}/trips/current`).subscribe({
      next: (trip) => this.trip.set(trip && trip.status === 'InProgress' ? trip : null),
      error: (error: HttpErrorResponse) => this.onError(error),
    });
  }

  /**
   * Reloads trips in progress and open disputes (Admin, Safety Manager), for example after the events page
   * keeps or removes a disputed event, so the sidebar count does not wait for the next refresh.
   */
  loadActivity(): void {
    this.http.get<DashboardActivity>(`${this.base}/dashboard/activity`).subscribe({
      next: (activity) => this.activitySignal.set(activity),
      error: (error: HttpErrorResponse) => this.onError(error),
    });
  }

  private loadJobs(): void {
    this.http.get<RecurringJobStatus[]>(`${this.base}/admin/jobs`).subscribe({
      next: (jobs) => this.jobs.set(jobs),
      error: (error: HttpErrorResponse) => this.onError(error),
    });
  }

  /** No answer at all (status 0) or a server error means the API is not healthy. */
  private onError(error: HttpErrorResponse): void {
    if (error.status === 0 || error.status >= 500) {
      this.healthy.set(false);
    }
  }

  private start(): void {
    this.refresh();
    clearInterval(this.timer);
    this.timer = setInterval(() => this.refresh(), SHELL_REFRESH_MS);
  }

  private stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.unread.set(null);
    this.activitySignal.set(null);
    this.jobs.set([]);
    this.trip.set(null);
    this.healthy.set(null);
  }
}
