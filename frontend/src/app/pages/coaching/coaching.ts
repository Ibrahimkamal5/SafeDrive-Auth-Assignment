import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';

import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import type { PagedResult } from '../../models/api.models';
import type { DriverDto } from '../../models/driver.models';
import type {
  CoachingSessionDto,
  CoachingSessionQuery,
  CoachingSessionStatus,
} from '../../models/coaching.models';
import type { DrivingEventDto } from '../../models/driving-event.models';
import { Auth } from '../../services/auth';
import { CoachingApi } from '../../services/coaching';
import { DriversApi } from '../../services/drivers';
import { EventsApi } from '../../services/events';
import { ToastService } from '../../services/toast';

type LoadState = 'loading' | 'ready' | 'error';
type SessionAction = 'reschedule' | 'complete' | null;

const PAGE_SIZE = 10;

@Component({
  selector: 'app-coaching',
  imports: [
    Badge,
    DatePipe,
    EmptyState,
    Icon,
    PageHeader,
    Pagination,
    Panel,
    Skeleton,
  ],
  templateUrl: './coaching.html',
  styleUrl: './coaching.css',
  host: { '(document:keydown.escape)': 'closeAction()' },
})
export class Coaching {
  private readonly api = inject(CoachingApi);
  private readonly driversApi = inject(DriversApi);
  private readonly eventsApi = inject(EventsApi);
  private readonly auth = inject(Auth);
  private readonly toast = inject(ToastService);

  protected readonly role = this.auth.role;
  protected readonly isStaff = computed(
    () => this.role() === 'Admin' || this.role() === 'SafetyManager',
  );
  protected readonly isDriver = computed(() => this.role() === 'Driver');

  protected readonly sessions = signal<CoachingSessionDto[]>([]);
  protected readonly state = signal<LoadState>('loading');
  protected readonly errorMessage = signal('');
  protected readonly page = signal(1);
  protected readonly totalCount = signal(0);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalCount() / PAGE_SIZE)),
  );

  protected readonly drivers = signal<DriverDto[]>([]);
  protected readonly availableEvents = signal<DrivingEventDto[]>([]);
  protected readonly selectedEventIds = signal<number[]>([]);

  protected readonly upcomingSessions = computed(() =>
    this.sessions().filter(
      (session) =>
        session.status === 'Scheduled' &&
        Date.parse(session.scheduledAt) >= Date.now(),
    ),
  );

  protected readonly pastSessions = computed(() =>
    this.sessions().filter(
      (session) =>
        session.status !== 'Scheduled' ||
        Date.parse(session.scheduledAt) < Date.now(),
    ),
  );

  protected readonly showCreateForm = signal(false);
  protected readonly creating = signal(false);
  protected readonly createError = signal('');
  protected readonly createDriverId = signal('');
  protected readonly createScheduledAt = signal('');
  protected readonly createTopic = signal('');

  protected readonly action = signal<SessionAction>(null);
  protected readonly selectedSession = signal<CoachingSessionDto | null>(null);
  protected readonly actionValue = signal('');
  protected readonly actionError = signal('');
  protected readonly submitting = signal(false);
  protected readonly busyId = signal<number | null>(null);

  constructor() {
    this.loadSessions();

    if (this.isStaff()) {
      this.loadDrivers();
    }
  }

  protected loadSessions(): void {
    this.state.set('loading');
    this.errorMessage.set('');

    const query: CoachingSessionQuery = {
      page: this.page(),
      pageSize: PAGE_SIZE,
      sortBy: 'scheduledAt',
      sortDirection: 'asc',
    };

    this.api.list(query).subscribe({
      next: (result: PagedResult<CoachingSessionDto>) => {
        this.sessions.set(result.items);
        this.totalCount.set(result.totalCount);
        this.page.set(result.page);
        this.state.set('ready');
      },
      error: (error: unknown) => {
        this.errorMessage.set(apiErrorMessage(error));
        this.state.set('error');
      },
    });
  }

  protected changePage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) {
      return;
    }

    this.page.set(nextPage);
    this.loadSessions();
  }

  private loadDrivers(): void {
    this.driversApi.list({ pageSize: 100, sortBy: 'name' }).subscribe({
      next: (result) => this.drivers.set(result.items.filter((driver) => driver.isActive)),
      error: (error: unknown) => this.toast.error(apiErrorMessage(error)),
    });
  }

  protected openCreateForm(): void {
    this.showCreateForm.set(true);
    this.createError.set('');
  }

  protected closeCreateForm(): void {
    if (this.creating()) {
      return;
    }

    this.showCreateForm.set(false);
    this.createError.set('');
    this.createDriverId.set('');
    this.createScheduledAt.set('');
    this.createTopic.set('');
    this.availableEvents.set([]);
    this.selectedEventIds.set([]);
  }

  protected onDriverChange(value: string): void {
    this.createDriverId.set(value);
    this.availableEvents.set([]);
    this.selectedEventIds.set([]);

    const driverId = Number(value);
    if (!Number.isInteger(driverId) || driverId <= 0) {
      return;
    }

    this.eventsApi.getEvents({
      driverId,
      page: 1,
      pageSize: 100,
      sortBy: 'occurredAt',
      sortDirection: 'desc',
    }).subscribe({
      next: (result) => {
        this.availableEvents.set(
          result.items.filter(
            (event) =>
              event.driverId === driverId && event.reviewStatus !== 'Dismissed',
          ),
        );
      },
      error: (error: unknown) => {
        this.createError.set(apiErrorMessage(error));
      },
    });
  }

  protected toggleEvent(eventId: number, checked: boolean): void {
    this.selectedEventIds.update((ids) =>
      checked ? [...new Set([...ids, eventId])] : ids.filter((id) => id !== eventId),
    );
  }

  protected createSession(): void {
    const driverId = Number(this.createDriverId());
    const scheduledAt = this.toIsoString(this.createScheduledAt());
    const topic = this.createTopic().trim();
    const eventIds = this.selectedEventIds();

    if (!Number.isInteger(driverId) || driverId <= 0) {
      this.createError.set('Please select a driver.');
      return;
    }

    if (!scheduledAt || Date.parse(scheduledAt) <= Date.now()) {
      this.createError.set('Please select a future date and time.');
      return;
    }

    if (topic.length < 3 || topic.length > 200) {
      this.createError.set('Topic must be between 3 and 200 characters.');
      return;
    }

    if (eventIds.length === 0) {
      this.createError.set('Select at least one driving event.');
      return;
    }

    this.creating.set(true);
    this.createError.set('');

    this.api.create({ driverId, scheduledAt, topic, eventIds }).subscribe({
      next: () => {
        this.creating.set(false);
        this.toast.success('Coaching session scheduled successfully.');
        this.closeCreateForm();
        this.page.set(1);
        this.loadSessions();
      },
      error: (error: unknown) => {
        this.creating.set(false);
        this.createError.set(apiErrorMessage(error));
      },
    });
  }

  protected canFinish(session: CoachingSessionDto): boolean {
    return (
      this.isStaff() &&
      session.status === 'Scheduled' &&
      Date.parse(session.scheduledAt) <= Date.now()
    );
  }

  protected canReschedule(session: CoachingSessionDto): boolean {
    return this.isStaff() && session.status === 'Scheduled';
  }

  protected openReschedule(session: CoachingSessionDto): void {
    if (!this.canReschedule(session)) {
      return;
    }

    this.selectedSession.set(session);
    this.action.set('reschedule');
    this.actionValue.set('');
    this.actionError.set('');
  }

  protected openComplete(session: CoachingSessionDto): void {
    if (!this.canFinish(session)) {
      return;
    }

    this.selectedSession.set(session);
    this.action.set('complete');
    this.actionValue.set('');
    this.actionError.set('');
  }

  protected closeAction(): void {
    if (this.submitting()) {
      return;
    }

    this.action.set(null);
    this.selectedSession.set(null);
    this.actionValue.set('');
    this.actionError.set('');
  }

  protected submitAction(): void {
    const session = this.selectedSession();
    const action = this.action();

    if (!session || !action || this.submitting()) {
      return;
    }

    if (action === 'reschedule') {
      const scheduledAt = this.toIsoString(this.actionValue());

      if (!scheduledAt || Date.parse(scheduledAt) <= Date.now()) {
        this.actionError.set('Choose a future date and time.');
        return;
      }

      this.submitting.set(true);
      this.api.reschedule(session.id, { scheduledAt }).subscribe({
        next: () => {
          this.submitting.set(false);
          this.toast.success('Coaching session rescheduled.');
          this.closeAction();
          this.loadSessions();
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.actionError.set(apiErrorMessage(error));
        },
      });

      return;
    }

    const notes = this.actionValue().trim();

    if (notes.length < 3 || notes.length > 2000) {
      this.actionError.set('Notes must be between 3 and 2000 characters.');
      return;
    }

    this.submitting.set(true);
    this.api.complete(session.id, { notes }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.toast.success('Coaching session completed.');
        this.closeAction();
        this.loadSessions();
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.actionError.set(apiErrorMessage(error));
      },
    });
  }

  protected markMissed(session: CoachingSessionDto): void {
    if (!this.canFinish(session) || this.busyId() !== null) {
      return;
    }

    this.busyId.set(session.id);

    this.api.markMissed(session.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success('Coaching session marked as missed.');
        this.loadSessions();
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  protected statusLabel(status: CoachingSessionStatus): string {
    return status === 'Scheduled'
      ? 'Scheduled'
      : status === 'Completed'
        ? 'Completed'
        : 'Missed';
  }

  protected isPast(session: CoachingSessionDto): boolean {
    return Date.parse(session.scheduledAt) < Date.now();
  }

  protected eventLabel(event: DrivingEventDto): string {
    return `${event.type} · ${event.severity} · ${new Date(event.occurredAt).toLocaleString()}`;
  }

  private toIsoString(value: string): string | undefined {
    if (!value) {
      return undefined;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
}
