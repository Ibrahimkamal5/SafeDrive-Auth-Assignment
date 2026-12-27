import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { FilterTab, FilterTabs } from '../../components/ui/filter-tabs/filter-tabs';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { Tone } from '../../helpers/format';
import { trimmedLength } from '../../helpers/validators';
import type { PagedResult } from '../../models/api.models';
import type {
  DrivingEventDto,
  DrivingEventQuery,
  EventSortBy,
  ReviewStatus,
} from '../../models/driving-event.models';
import {
  EVENT_TYPE_LABELS,
  type DrivingEventType,
  type Severity,
} from '../../models/live-event.models';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { DriversApi } from '../../services/drivers';
import { EventsApi } from '../../services/events';
import { ShellData } from '../../services/shell-data';
import { ToastService } from '../../services/toast';

type LoadState = 'loading' | 'ready' | 'error';
/** dispute: the driver explains why an event is wrong. dismiss: staff remove a disputed event from the score. */
type EventAction = 'dispute' | 'dismiss' | null;

const PAGE_SIZE = 10;
const DISPUTE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const STATUS_TONES: Record<ReviewStatus, Tone> = {
  New: 'neutral',
  Reviewed: 'info',
  Disputed: 'warning',
  Accepted: 'primary',
  Dismissed: 'success',
};

const SEVERITY_TONES: Record<Severity, Tone> = {
  Low: 'neutral',
  Medium: 'warning',
  High: 'danger',
};

/**
 * Events & disputes (FR-20, FR-21, #73).
 *
 * Drivers see their own events and dispute one within 7 days, with a reason. Safety Managers and Admins open on
 * the disputed events, and decide each one:
 * - **Keep event** (`/accept`): the dispute is rejected and the event stays in the score.
 * - **Remove event** (`/dismiss`, note required): the dispute is upheld, the event leaves the score and the trip
 *   score is recalculated.
 * New events can also be marked as reviewed. Filters apply as soon as they change.
 *
 * The dispute reason and the decision note are one reactive form control, with its validators and its message
 * under the field.
 */
@Component({
  selector: 'app-events',
  imports: [
    Badge,
    DatePipe,
    DecimalPipe,
    EmptyState,
    FilterTabs,
    Icon,
    PageHeader,
    Pagination,
    Panel,
    ReactiveFormsModule,
    Skeleton,
  ],
  templateUrl: './events.html',
  styleUrl: './events.css',
  host: { '(document:keydown.escape)': 'closeAction()' },
})
export class Events implements OnInit {
  private readonly api = inject(EventsApi);
  private readonly drivers = inject(DriversApi);
  private readonly auth = inject(Auth);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly shell = inject(ShellData);

  protected readonly role = this.auth.role;
  protected readonly isStaff = computed(
    () => this.role() === 'Admin' || this.role() === 'SafetyManager',
  );
  protected readonly isDriver = computed(() => this.role() === 'Driver');

  protected readonly events = signal<DrivingEventDto[]>([]);
  protected readonly state = signal<LoadState>('loading');
  protected readonly errorMessage = signal('');
  protected readonly page = signal(1);
  protected readonly totalCount = signal(0);
  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalCount() / PAGE_SIZE)),
  );
  protected readonly pageSize = PAGE_SIZE;

  protected readonly typeFilter = signal('');
  protected readonly severityFilter = signal('');
  /** Staff open on the disputes waiting for a decision; drivers see all their events. */
  protected readonly statusFilter = signal(this.isStaff() ? 'Disputed' : '');
  protected readonly driverIdFilter = signal('');
  protected readonly tripIdFilter = signal('');
  protected readonly fromFilter = signal('');
  protected readonly toFilter = signal('');
  /** Newest first. */
  protected readonly sortBy = signal<EventSortBy>('occurredAt');
  protected readonly sortDirection = signal<'asc' | 'desc'>('desc');

  protected readonly action = signal<EventAction>(null);
  protected readonly selectedEvent = signal<DrivingEventDto | null>(null);
  /** Error returned by the API for the open dialog (the field's own message shows under it). */
  protected readonly actionError = signal('');
  /** The dispute reason or the decision note: 5 to 1000 characters, spaces around the text not counted. */
  protected readonly actionText = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, trimmedLength(5, 1000)],
  });
  protected readonly submitting = signal(false);
  /** The event whose keep / mark-reviewed request is on its way. */
  protected readonly busyId = signal<number | null>(null);

  /** Driver names for staff: the event list only carries the driver id. */
  protected readonly driverNames = signal<ReadonlyMap<number, string>>(new Map());
  protected readonly driverOptions = computed(() =>
    [...this.driverNames().entries()].sort((a, b) => a[1].localeCompare(b[1])),
  );

  protected readonly typeLabels = EVENT_TYPE_LABELS;
  protected readonly eventTypes = Object.keys(EVENT_TYPE_LABELS) as DrivingEventType[];
  protected readonly severities: readonly Severity[] = ['Low', 'Medium', 'High'];
  protected readonly statusTabs: readonly FilterTab[] = [
    { value: 'Disputed', label: 'Disputed' },
    { value: 'New', label: 'New' },
    { value: 'Reviewed', label: 'Reviewed' },
    { value: 'Accepted', label: 'Kept' },
    { value: 'Dismissed', label: 'Removed' },
    { value: '', label: 'All' },
  ];

  protected readonly hasFilters = computed(
    () =>
      !!this.typeFilter() ||
      !!this.severityFilter() ||
      !!this.statusFilter() ||
      !!this.driverIdFilter() ||
      !!this.tripIdFilter() ||
      !!this.fromFilter() ||
      !!this.toFilter(),
  );

  /** Loads the page data once Angular has created the component. */
  ngOnInit(): void {
    this.loadEvents();
    if (this.isStaff()) {
      this.loadDriverNames();
    }
  }

  protected loadEvents(): void {
    this.state.set('loading');
    this.errorMessage.set('');

    const query: DrivingEventQuery = {
      page: this.page(),
      pageSize: PAGE_SIZE,
      sortBy: this.sortBy(),
      sortDirection: this.sortDirection(),
      type: (this.typeFilter() as DrivingEventType) || undefined,
      severity: (this.severityFilter() as Severity) || undefined,
      reviewStatus: (this.statusFilter() as ReviewStatus) || undefined,
      driverId: this.isStaff() && this.driverIdFilter() ? Number(this.driverIdFilter()) : undefined,
      tripId: this.tripIdFilter() ? Number(this.tripIdFilter()) : undefined,
      from: this.toIsoString(this.fromFilter()),
      to: this.toIsoString(this.toFilter(), true),
    };

    this.api.getEvents(query).subscribe({
      next: (result: PagedResult<DrivingEventDto>) => {
        this.events.set(result.items);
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

  protected applyFilters(): void {
    this.page.set(1);
    this.loadEvents();
  }

  /** Sets one filter and reloads page 1. */
  protected setFilter(
    filter: 'type' | 'severity' | 'status' | 'driver' | 'trip' | 'from' | 'to',
    value: string,
  ): void {
    const signals = {
      type: this.typeFilter,
      severity: this.severityFilter,
      status: this.statusFilter,
      driver: this.driverIdFilter,
      trip: this.tripIdFilter,
      from: this.fromFilter,
      to: this.toFilter,
    };
    const next = value.trim();
    if (signals[filter]() === next) {
      return;
    }
    signals[filter].set(next);
    this.applyFilters();
  }

  protected clearFilters(): void {
    this.typeFilter.set('');
    this.severityFilter.set('');
    this.statusFilter.set('');
    this.driverIdFilter.set('');
    this.tripIdFilter.set('');
    this.fromFilter.set('');
    this.toFilter.set('');
    this.page.set(1);
    this.loadEvents();
  }

  protected changePage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) {
      return;
    }

    this.page.set(nextPage);
    this.loadEvents();
  }

  /** A click on a column header: the same column flips the order, another column starts with the most recent / severe. */
  protected sortOn(column: EventSortBy): void {
    if (column === this.sortBy()) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortBy.set(column);
      this.sortDirection.set('desc');
    }
    this.page.set(1);
    this.loadEvents();
  }

  protected ariaSort(column: EventSortBy): 'ascending' | 'descending' | 'none' {
    if (column !== this.sortBy()) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  protected driverName(event: DrivingEventDto): string {
    return this.driverNames().get(event.driverId) ?? `Driver #${event.driverId}`;
  }

  protected statusTone(status: ReviewStatus): Tone {
    return STATUS_TONES[status] ?? 'neutral';
  }

  protected statusLabel(status: ReviewStatus): string {
    return status === 'Accepted' ? 'Kept' : status === 'Dismissed' ? 'Removed' : status;
  }

  protected severityTone(severity: Severity): Tone {
    return SEVERITY_TONES[severity] ?? 'neutral';
  }

  protected canDispute(event: DrivingEventDto): boolean {
    if (!this.isDriver()) {
      return false;
    }

    if (event.reviewStatus !== 'New' && event.reviewStatus !== 'Reviewed') {
      return false;
    }

    const occurredAt = Date.parse(event.occurredAt);
    return (
      Number.isFinite(occurredAt) &&
      Date.now() - occurredAt <= DISPUTE_WINDOW_MS &&
      Date.now() >= occurredAt
    );
  }

  protected canMarkReviewed(event: DrivingEventDto): boolean {
    return this.isStaff() && event.reviewStatus === 'New';
  }

  protected canReviewDispute(event: DrivingEventDto): boolean {
    return this.isStaff() && event.reviewStatus === 'Disputed';
  }

  protected openDispute(event: DrivingEventDto): void {
    if (!this.canDispute(event)) {
      return;
    }

    this.selectedEvent.set(event);
    this.action.set('dispute');
    this.actionText.reset();
    this.actionError.set('');
  }

  /** Opens the note form to remove a disputed event from the score (POST /dismiss). */
  protected openDismiss(event: DrivingEventDto): void {
    if (!this.canReviewDispute(event)) {
      return;
    }

    this.selectedEvent.set(event);
    this.action.set('dismiss');
    this.actionText.reset();
    this.actionError.set('');
  }

  protected closeAction(): void {
    if (this.submitting()) {
      return;
    }

    this.action.set(null);
    this.selectedEvent.set(null);
    this.actionError.set('');
  }

  /** True when the field's message should show: the text is invalid and the field was left or submitted. */
  protected showActionTextError(): boolean {
    return this.actionText.invalid && this.actionText.touched;
  }

  protected submitAction(): void {
    const event = this.selectedEvent();
    const action = this.action();

    if (!event || !action || this.submitting()) {
      return;
    }

    if (this.actionText.invalid) {
      this.actionText.markAsTouched();
      return;
    }

    const text = this.actionText.value.trim();

    this.submitting.set(true);
    this.actionError.set('');

    const request =
      action === 'dispute'
        ? this.api.submitDispute(event.id, { reason: text })
        : this.api.dismissDispute(event.id, { note: text });

    request.subscribe({
      next: () => {
        this.toast.success(
          action === 'dispute'
            ? 'Your dispute was sent to the safety managers.'
            : 'The event was removed from the driver’s score.',
        );
        this.finishAction();
        this.loadEvents();
        if (action === 'dismiss') {
          this.shell.loadActivity(); // one dispute fewer in the sidebar count
        }
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.actionError.set(apiErrorMessage(error));
      },
    });
  }

  protected async markReviewed(event: DrivingEventDto): Promise<void> {
    if (!this.canMarkReviewed(event)) {
      return;
    }

    const accepted = await this.confirm.ask({
      title: 'Mark event as reviewed?',
      message: `${EVENT_TYPE_LABELS[event.type] ?? event.type} on trip #${event.tripId} is marked as reviewed. It stays in the score, and the driver can still dispute it within 7 days.`,
      confirmLabel: 'Mark reviewed',
    });

    if (!accepted) {
      return;
    }

    this.busyId.set(event.id);
    this.api.markReviewed(event.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success('Event marked as reviewed.');
        this.loadEvents();
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  /** Keeps a disputed event in the score (POST /accept): the dispute is rejected. */
  protected async acceptDispute(event: DrivingEventDto): Promise<void> {
    if (!this.canReviewDispute(event)) {
      return;
    }

    const accepted = await this.confirm.ask({
      title: 'Keep this event?',
      message: `The dispute is rejected and the event stays in ${this.driverName(event)}’s score. The driver is notified.`,
      confirmLabel: 'Keep event',
    });

    if (!accepted) {
      return;
    }

    this.busyId.set(event.id);
    this.api.acceptDispute(event.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success('The event was kept in the driver’s score.');
        this.loadEvents();
        this.shell.loadActivity(); // one dispute fewer in the sidebar count
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  private finishAction(): void {
    this.submitting.set(false);
    this.action.set(null);
    this.selectedEvent.set(null);
    this.actionError.set('');
  }

  /** Names for the driver filter and the Driver column. Without them the page still works with ids. */
  private loadDriverNames(): void {
    this.drivers.list({ pageSize: 100, sortBy: 'name' }).subscribe({
      next: (result) =>
        this.driverNames.set(new Map(result.items.map((driver) => [driver.id, driver.fullName]))),
      error: () => undefined,
    });
  }

  /** A yyyy-MM-dd date as an ISO instant: the start of that day, or its end for the "to" bound. */
  private toIsoString(value: string, endOfDay = false): string | undefined {
    if (!value) {
      return undefined;
    }

    const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00'}`);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
}
