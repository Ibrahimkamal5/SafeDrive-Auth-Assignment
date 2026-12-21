import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { TripMap } from '../../components/trip-map/trip-map';
import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { ScorePill } from '../../components/ui/score-pill/score-pill';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { formatDuration } from '../../helpers/duration';
import { Tone } from '../../helpers/format';
import { ReviewStatus } from '../../models/driving-event.models';
import { EVENT_TYPE_LABELS, Severity } from '../../models/live-event.models';
import { TRIP_STATUS_LABELS, TripDetailsDto } from '../../models/trip.models';
import { Auth } from '../../services/auth';
import { TripsApi } from '../../services/trips';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; trip: TripDetailsDto }
  | { status: 'notFound' }
  | { status: 'error'; message: string };

/** Review statuses as the events page names them (#73): by their effect on the score. */
export const REVIEW_LABELS: Readonly<Record<ReviewStatus, string>> = {
  New: 'New',
  Reviewed: 'Reviewed',
  Disputed: 'Disputed',
  Accepted: 'Kept',
  Dismissed: 'Removed',
};

const REVIEW_TONES: Readonly<Record<ReviewStatus, Tone>> = {
  New: 'neutral',
  Reviewed: 'info',
  Disputed: 'warning',
  Accepted: 'primary',
  Dismissed: 'success',
};

const SEVERITY_TONES: Readonly<Record<Severity, Tone>> = {
  Low: 'neutral',
  Medium: 'warning',
  High: 'danger',
};

/**
 * Trip details (FR-14): one trip from `GET /api/trips/{id}` with its score, distance, duration and every driving
 * event, oldest first, in a list and on a map with the route between them. Selecting an event in the list opens
 * it on the map and the other way round. Removed (dismissed) events are listed and drawn faded: they no longer
 * count in the score.
 *
 * Drivers open their own trips only; the API answers 404 for anybody else's, shown as "Trip not found".
 */
@Component({
  selector: 'app-trip-details',
  imports: [
    Badge,
    DatePipe,
    DecimalPipe,
    EmptyState,
    Icon,
    PageHeader,
    Panel,
    RouterLink,
    ScorePill,
    Skeleton,
    TripMap,
  ],
  templateUrl: './trip-details.html',
  styleUrl: './trip-details.css',
})
export class TripDetails {
  private readonly api = inject(TripsApi);
  private readonly auth = inject(Auth);

  /** The :id route parameter, bound by the router (withComponentInputBinding). */
  readonly id = input<string>();

  protected readonly isDriver = computed(() => this.auth.role() === 'Driver');
  protected readonly typeLabels = EVENT_TYPE_LABELS;
  protected readonly reviewLabels = REVIEW_LABELS;
  protected readonly reviewTones = REVIEW_TONES;
  protected readonly severityTones = SEVERITY_TONES;
  protected readonly statusLabels = TRIP_STATUS_LABELS;

  /** Bumped by "Try again". */
  private readonly reloads = signal(0);

  protected readonly state = toSignal(
    combineLatest([toObservable(this.id), toObservable(this.reloads)]).pipe(
      switchMap(([id]) => {
        const tripId = Number(id);
        if (!Number.isInteger(tripId) || tripId <= 0) {
          return of<LoadState>({ status: 'notFound' });
        }
        return this.api.get(tripId).pipe(
          map((trip): LoadState => ({ status: 'ready', trip })),
          catchError((error: unknown) =>
            of<LoadState>(
              error instanceof HttpErrorResponse && error.status === 404
                ? { status: 'notFound' }
                : { status: 'error', message: apiErrorMessage(error) },
            ),
          ),
          startWith<LoadState>({ status: 'loading' }),
        );
      }),
    ),
    { initialValue: { status: 'loading' } as LoadState },
  );

  protected readonly trip = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.trip : null;
  });

  /** Events that still count in the score (not removed after a dispute). */
  protected readonly countedEvents = computed(
    () => this.trip()?.events.filter((e) => e.reviewStatus !== 'Dismissed').length ?? 0,
  );

  protected readonly duration = computed(() => {
    const trip = this.trip();
    return trip ? formatDuration(trip.startedAt, trip.endedAt) : '';
  });

  /** The event highlighted in the list and opened on the map. */
  protected readonly selectedId = signal<number | null>(null);

  protected select(id: number): void {
    this.selectedId.set(id);
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }
}
