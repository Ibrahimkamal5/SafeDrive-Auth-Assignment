import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { type FilterTab, FilterTabs } from '../../components/ui/filter-tabs/filter-tabs';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { atLeastOne, futureDateTime, trimmedLength } from '../../helpers/validators';
import type { PagedResult } from '../../models/api.models';
import type { DriverDto } from '../../models/driver.models';
import type {
  CoachingSessionDto,
  CoachingSessionQuery,
  CoachingSessionStatus,
} from '../../models/coaching.models';
import type { DrivingEventDto } from '../../models/driving-event.models';
import { EVENT_TYPE_LABELS } from '../../models/live-event.models';
import { Auth } from '../../services/auth';
import { CoachingApi } from '../../services/coaching';
import { ConfirmService } from '../../services/confirm';
import { DriversApi } from '../../services/drivers';
import { EventsApi } from '../../services/events';
import { ToastService } from '../../services/toast';

type LoadState = 'loading' | 'ready' | 'error';
type SessionAction = 'reschedule' | 'complete' | null;

const PAGE_SIZE = 10;
/** Scheduled sessions are few at a time, so they are loaded in one request, soonest first. */
const SCHEDULED_LIMIT = 100;

type HistoryStatus = Exclude<CoachingSessionStatus, 'Scheduled'>;

/**
 * Coaching sessions (FR-22, FR-23, #74).
 *
 * Two lists, each loaded by its own request so that paging never hides one behind the other:
 * - **Scheduled**: every session that is still scheduled, soonest first. A session whose time has passed
 *   waits for staff to record the outcome: complete it with notes, or mark it as missed.
 * - **History**: completed or missed sessions, most recent first, one page at a time.
 *
 * Drivers see only their own sessions (the API filters them). Staff schedule a session for a driver with
 * the events to discuss, reschedule it, and can narrow both lists to one driver.
 *
 * The schedule form and the reschedule / complete dialog are reactive forms: each field has its validators and
 * shows its message under the field once it is touched or the user tries to save.
 */
@Component({
  selector: 'app-coaching',
  imports: [
    Badge,
    DatePipe,
    EmptyState,
    FilterTabs,
    Icon,
    NgTemplateOutlet,
    PageHeader,
    ReactiveFormsModule,
    Pagination,
    Panel,
    Skeleton,
  ],
  templateUrl: './coaching.html',
  styleUrl: './coaching.css',
  host: { '(document:keydown.escape)': 'onEscape()' },
})
export class Coaching implements OnInit {
  private readonly api = inject(CoachingApi);
  private readonly driversApi = inject(DriversApi);
  private readonly eventsApi = inject(EventsApi);
  private readonly auth = inject(Auth);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly role = this.auth.role;
  protected readonly isStaff = computed(
    () => this.role() === 'Admin' || this.role() === 'SafetyManager',
  );
  protected readonly isDriver = computed(() => this.role() === 'Driver');

  /** Sessions that are still scheduled (soonest first), including those whose time has passed. */
  protected readonly scheduled = signal<CoachingSessionDto[]>([]);
  /** One page of completed or missed sessions (most recent first). */
  protected readonly history = signal<CoachingSessionDto[]>([]);
  protected readonly state = signal<LoadState>('loading');
  protected readonly errorMessage = signal('');
  protected readonly page = signal(1);
  protected readonly totalCount = signal(0);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalCount() / PAGE_SIZE)),
  );

  protected readonly historyStatus = signal<HistoryStatus>('Completed');
  protected readonly historyTabs: readonly FilterTab[] = [
    { value: 'Completed', label: 'Completed' },
    { value: 'Missed', label: 'Missed' },
  ];
  /** Staff only: show the sessions of one driver ('' = all drivers). */
  protected readonly driverFilter = signal('');

  protected readonly drivers = signal<DriverDto[]>([]);
  protected readonly availableEvents = signal<DrivingEventDto[]>([]);

  /** Scheduled sessions whose time has passed: staff still have to record the outcome. */
  protected readonly needsOutcome = computed(() =>
    this.scheduled().filter((session) => this.isPast(session)),
  );
  protected readonly upcoming = computed(() =>
    this.scheduled().filter((session) => !this.isPast(session)),
  );

  protected readonly showCreateForm = signal(false);
  protected readonly creating = signal(false);
  /** Error returned by the API when scheduling fails (field errors show under each field). */
  protected readonly createError = signal('');
  /** The schedule form. eventIds holds the ids of the ticked driving events. */
  protected readonly createForm = this.fb.group({
    driverId: ['', Validators.required],
    scheduledAt: ['', [Validators.required, futureDateTime()]],
    topic: ['', [Validators.required, trimmedLength(3, 200)]],
    eventIds: this.fb.control<number[]>([], atLeastOne()),
  });

  /** Choosing another driver clears the ticked events and loads that driver's events. */
  private readonly driverChanges = this.createForm.controls.driverId.valueChanges
    .pipe(takeUntilDestroyed())
    .subscribe(() => this.onDriverChange());

  protected readonly action = signal<SessionAction>(null);
  protected readonly selectedSession = signal<CoachingSessionDto | null>(null);
  /** Error returned by the API for the open dialog (field errors show under each field). */
  protected readonly actionError = signal('');
  /**
   * The reschedule / complete dialog. Only the control of the open action is enabled, so the other one is left
   * out of the validation and of the value.
   */
  protected readonly actionForm = this.fb.group({
    scheduledAt: ['', [Validators.required, futureDateTime()]],
    notes: ['', [Validators.required, trimmedLength(3, 2000)]],
  });
  protected readonly submitting = signal(false);
  protected readonly busyId = signal<number | null>(null);

  /** Loads the page data once Angular has created the component. */
  ngOnInit(): void {
    this.loadSessions();

    if (this.isStaff()) {
      this.loadDrivers();
    }
  }

  /** Loads both lists: every scheduled session and the current page of the history. */
  protected loadSessions(): void {
    this.state.set('loading');
    this.errorMessage.set('');
    const driverId =
      this.isStaff() && this.driverFilter() ? Number(this.driverFilter()) : undefined;

    const scheduledQuery: CoachingSessionQuery = {
      page: 1,
      pageSize: SCHEDULED_LIMIT,
      status: 'Scheduled',
      driverId,
      sortBy: 'scheduledAt',
      sortDirection: 'asc',
    };
    const historyQuery: CoachingSessionQuery = {
      page: this.page(),
      pageSize: PAGE_SIZE,
      status: this.historyStatus(),
      driverId,
      sortBy: 'scheduledAt',
      sortDirection: 'desc',
    };

    let pending = 2;
    const loaded = () => {
      pending -= 1;
      if (pending === 0 && this.state() === 'loading') {
        this.state.set('ready');
      }
    };
    const failed = (error: unknown) => {
      this.errorMessage.set(apiErrorMessage(error));
      this.state.set('error');
    };

    this.api.list(scheduledQuery).subscribe({
      next: (result: PagedResult<CoachingSessionDto>) => {
        this.scheduled.set(result.items);
        loaded();
      },
      error: failed,
    });
    this.api.list(historyQuery).subscribe({
      next: (result: PagedResult<CoachingSessionDto>) => {
        this.history.set(result.items);
        this.totalCount.set(result.totalCount);
        this.page.set(result.page);
        loaded();
      },
      error: failed,
    });
  }

  protected setHistoryStatus(value: string): void {
    if (value !== 'Completed' && value !== 'Missed') {
      return;
    }
    this.historyStatus.set(value);
    this.page.set(1);
    this.loadSessions();
  }

  protected setDriverFilter(value: string): void {
    this.driverFilter.set(value);
    this.page.set(1);
    this.loadSessions();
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

  /** Opens the schedule form empty. Resetting here also clears a field left touched when the form was closed. */
  protected openCreateForm(): void {
    this.createForm.reset();
    this.availableEvents.set([]);
    this.showCreateForm.set(true);
    this.createError.set('');
  }

  protected closeCreateForm(): void {
    if (this.creating()) {
      return;
    }

    this.showCreateForm.set(false);
    this.createError.set('');
    this.createForm.reset();
    this.availableEvents.set([]);
  }

  /** The driver changed: clear the ticked events and load the events that driver can discuss. */
  private onDriverChange(): void {
    this.availableEvents.set([]);
    this.createForm.controls.eventIds.setValue([]);

    const driverId = Number(this.createForm.controls.driverId.value);
    if (!Number.isInteger(driverId) || driverId <= 0) {
      return;
    }

    this.eventsApi
      .getEvents({
        driverId,
        page: 1,
        pageSize: 100,
        sortBy: 'occurredAt',
        sortDirection: 'desc',
      })
      .subscribe({
        next: (result) => {
          this.availableEvents.set(
            result.items.filter(
              (event) => event.driverId === driverId && event.reviewStatus !== 'Dismissed',
            ),
          );
        },
        error: (error: unknown) => {
          this.createError.set(apiErrorMessage(error));
        },
      });
  }

  protected isEventSelected(eventId: number): boolean {
    return this.createForm.controls.eventIds.value.includes(eventId);
  }

  protected toggleEvent(eventId: number, checked: boolean): void {
    const control = this.createForm.controls.eventIds;
    const ids = control.value;
    control.setValue(
      checked ? [...new Set([...ids, eventId])] : ids.filter((id) => id !== eventId),
    );
    control.markAsTouched();
  }

  /** True when a field's message should show: the field is invalid and was touched (or the user tried to save). */
  protected showError(control: AbstractControl): boolean {
    return control.invalid && control.touched;
  }

  protected createSession(): void {
    if (this.creating()) {
      return;
    }
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    const value = this.createForm.getRawValue();
    const driverId = Number(value.driverId);
    const scheduledAt = this.toIsoString(value.scheduledAt);
    const topic = value.topic.trim();
    const eventIds = value.eventIds;

    if (!scheduledAt) {
      return;
    }

    this.creating.set(true);
    this.createError.set('');

    this.api.create({ driverId, scheduledAt, topic, eventIds }).subscribe({
      next: () => {
        this.creating.set(false);
        this.toast.success('Coaching session scheduled. The driver has been notified.');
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
    this.resetActionForm('scheduledAt');
  }

  protected openComplete(session: CoachingSessionDto): void {
    if (!this.canFinish(session)) {
      return;
    }

    this.selectedSession.set(session);
    this.action.set('complete');
    this.resetActionForm('notes');
  }

  /** Escape closes the open dialog: an action first, then the schedule form. */
  protected onEscape(): void {
    if (this.action()) {
      this.closeAction();
    } else if (this.showCreateForm()) {
      this.closeCreateForm();
    }
  }

  protected closeAction(): void {
    if (this.submitting()) {
      return;
    }

    this.action.set(null);
    this.selectedSession.set(null);
    this.actionForm.reset();
    this.actionError.set('');
  }

  /** Clears the dialog and enables only the control of the action being opened. */
  private resetActionForm(field: 'scheduledAt' | 'notes'): void {
    this.actionForm.reset();
    this.actionError.set('');
    const { scheduledAt, notes } = this.actionForm.controls;
    if (field === 'scheduledAt') {
      scheduledAt.enable();
      notes.disable();
    } else {
      notes.enable();
      scheduledAt.disable();
    }
  }

  protected submitAction(): void {
    const session = this.selectedSession();
    const action = this.action();

    if (!session || !action || this.submitting()) {
      return;
    }
    if (this.actionForm.invalid) {
      this.actionForm.markAllAsTouched();
      return;
    }

    if (action === 'reschedule') {
      const scheduledAt = this.toIsoString(this.actionForm.controls.scheduledAt.value);
      if (!scheduledAt) {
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

    const notes = this.actionForm.controls.notes.value.trim();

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

  protected async markMissed(session: CoachingSessionDto): Promise<void> {
    if (!this.canFinish(session) || this.busyId() !== null) {
      return;
    }

    const confirmed = await this.confirm.ask({
      title: 'Mark this session as missed?',
      message: `${session.driverName} did not attend "${session.topic}". A missed session cannot be completed afterwards.`,
      confirmLabel: 'Mark missed',
      tone: 'danger',
    });
    if (!confirmed) {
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

  protected isPast(session: CoachingSessionDto): boolean {
    return Date.parse(session.scheduledAt) < Date.now();
  }

  /** "HarshBraking" -> "Harsh braking". */
  protected typeLabel(type: string): string {
    return EVENT_TYPE_LABELS[type as keyof typeof EVENT_TYPE_LABELS] ?? type;
  }

  /** The earliest value the date inputs accept: the current minute, in local time. */
  protected minDateTime(): string {
    const now = new Date();
    now.setSeconds(0, 0);
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  private toIsoString(value: string): string | undefined {
    if (!value) {
      return undefined;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
}
