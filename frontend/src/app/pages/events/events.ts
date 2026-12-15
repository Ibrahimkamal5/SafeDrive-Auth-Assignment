
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { PageHeader } from '../../components/ui/page-header/page-header';
import { apiErrorMessage } from '../../helpers/api-error';
import type { PagedResult } from '../../models/api.models';
import type {
  DrivingEventDto,
  DrivingEventQuery,
  EventSortBy,
  ReviewStatus,
} from '../../models/driving-event.models';
import type { DrivingEventType, Severity } from '../../models/live-event.models';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { EventsApi } from '../../services/events';
import { ToastService } from '../../services/toast';

type LoadState = 'loading' | 'ready' | 'error';
type EventAction = 'dispute' | 'dismiss' | null;

const PAGE_SIZE = 10;

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [DatePipe, FormsModule, PageHeader],
  templateUrl: './events.html',
  styleUrl: './events.css',
})
export class Events {
  private readonly api = inject(EventsApi);
  private readonly auth = inject(Auth);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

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

  protected readonly typeFilter = signal('');
  protected readonly severityFilter = signal('');
  protected readonly statusFilter = signal('');
  protected readonly driverIdFilter = signal('');
  protected readonly tripIdFilter = signal('');
  protected readonly fromFilter = signal('');
  protected readonly toFilter = signal('');
  protected readonly sortBy = signal<EventSortBy>('occurredAt');
  protected readonly sortDirection = signal<'asc' | 'desc'>('asc');

  protected readonly action = signal<EventAction>(null);
  protected readonly selectedEvent = signal<DrivingEventDto | null>(null);
  protected readonly actionError = signal('');
  protected readonly submitting = signal(false);

  protected readonly eventTypes: readonly DrivingEventType[] = [
    'Speeding',
    'HarshBraking',
    'HarshAcceleration',
    'SharpTurn',
    'PhoneUse',
  ];

  protected readonly severities: readonly Severity[] = [
    'Low',
    'Medium',
    'High',
  ];

  protected readonly statuses: readonly ReviewStatus[] = [
    'New',
    'Reviewed',
    'Disputed',
    'Accepted',
    'Dismissed',
  ];

  constructor() {
    this.loadEvents();
  }

  protected loadEvents(): void {
    this.state.set('loading');
    this.errorMessage.set('');

    const query: DrivingEventQuery = {
      page: this.page(),
      pageSize: PAGE_SIZE,
      sortBy: this.sortBy(),
      sortDirection: this.sortDirection(),
      type: this.typeFilter() as DrivingEventType || undefined,
      severity: this.severityFilter() as Severity || undefined,
      reviewStatus: this.statusFilter() as ReviewStatus || undefined,
      driverId: this.isStaff() && this.driverIdFilter()
        ? Number(this.driverIdFilter())
        : undefined,
      tripId: this.tripIdFilter() ? Number(this.tripIdFilter()) : undefined,
      from: this.toIsoString(this.fromFilter()),
      to: this.toIsoString(this.toFilter()),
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

  protected clearFilters(): void {
    this.typeFilter.set('');
    this.severityFilter.set('');
    this.statusFilter.set('');
    this.driverIdFilter.set('');
    this.tripIdFilter.set('');
    this.fromFilter.set('');
    this.toFilter.set('');
    this.sortBy.set('occurredAt');
    this.sortDirection.set('asc');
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

  protected changeSort(value: string): void {
    if (value !== 'occurredAt' && value !== 'severity') {
      return;
    }

    this.sortBy.set(value);
    this.page.set(1);
    this.loadEvents();
  }

  protected changeDirection(value: string): void {
    if (value !== 'asc' && value !== 'desc') {
      return;
    }

    this.sortDirection.set(value);
    this.page.set(1);
    this.loadEvents();
  }

  protected canDispute(event: DrivingEventDto): boolean {
    if (!this.isDriver()) {
      return false;
    }

    if (event.reviewStatus !== 'New' && event.reviewStatus !== 'Reviewed') {
      return false;
    }

    const occurredAt = Date.parse(event.occurredAt);
    const sevenDays = 7 * 24 * 60 * 60 * 1000;

    return Number.isFinite(occurredAt)
      && Date.now() - occurredAt <= sevenDays
      && Date.now() >= occurredAt;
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
    this.actionError.set('');
  }

  protected openDismiss(event: DrivingEventDto): void {
    if (!this.canReviewDispute(event)) {
      return;
    }

    this.selectedEvent.set(event);
    this.action.set('dismiss');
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

  protected submitAction(value: string): void {
    const event = this.selectedEvent();
    const action = this.action();
    const text = value.trim();

    if (!event || !action || this.submitting()) {
      return;
    }

    if (text.length < 5 || text.length > 1000) {
      this.actionError.set('Please enter between 5 and 1000 characters.');
      return;
    }

    this.submitting.set(true);
    this.actionError.set('');

    const request = action === 'dispute'
      ? this.api.submitDispute(event.id, { reason: text })
      : this.api.dismissDispute(event.id, { note: text });

    request.subscribe({
      next: () => {
        this.toast.success(
          action === 'dispute'
            ? 'Your dispute was submitted.'
            : 'The dispute was dismissed.',
        );
        this.finishAction();
        this.loadEvents();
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
      message: `Event #${event.id} will be marked as reviewed.`,
      confirmLabel: 'Mark reviewed',
    });

    if (!accepted) {
      return;
    }

    this.api.markReviewed(event.id).subscribe({
      next: () => {
        this.toast.success('Event marked as reviewed.');
        this.loadEvents();
      },
      error: (error: unknown) => this.toast.error(apiErrorMessage(error)),
    });
  }

  protected async acceptDispute(event: DrivingEventDto): Promise<void> {
    if (!this.canReviewDispute(event)) {
      return;
    }

    const accepted = await this.confirm.ask({
      title: 'Accept this dispute?',
      message: 'The event will remain included in the driver score.',
      confirmLabel: 'Accept dispute',
    });

    if (!accepted) {
      return;
    }

    this.api.acceptDispute(event.id).subscribe({
      next: () => {
        this.toast.success('Dispute accepted.');
        this.loadEvents();
      },
      error: (error: unknown) => this.toast.error(apiErrorMessage(error)),
    });
  }

  protected statusClass(status: ReviewStatus): string {
    return `status-${status.toLowerCase()}`;
  }

  protected trackEvent(_index: number, event: DrivingEventDto): number {
    return event.id;
  }

  private finishAction(): void {
    this.submitting.set(false);
    this.action.set(null);
    this.selectedEvent.set(null);
    this.actionError.set('');
  }

  private toIsoString(value: string): string | undefined {
    if (!value) {
      return undefined;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
}
