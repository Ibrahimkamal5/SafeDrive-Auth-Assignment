import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { FilterTab, FilterTabs } from '../../components/ui/filter-tabs/filter-tabs';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { ScorePill } from '../../components/ui/score-pill/score-pill';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { formatDuration } from '../../helpers/duration';
import { PagedResult } from '../../models/api.models';
import {
  TRIP_STATUS_LABELS,
  TripDto,
  TripQuery,
  TripSortBy,
  TripStatus,
} from '../../models/trip.models';
import { VehicleDto } from '../../models/vehicle.models';
import { Auth } from '../../services/auth';
import { DriversApi } from '../../services/drivers';
import { TripsApi } from '../../services/trips';
import { VehiclesApi } from '../../services/vehicles';

/** Rows per page. */
export const TRIPS_PAGE_SIZE = 10;

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; result: PagedResult<TripDto> }
  | { status: 'error'; message: string };

/** Query parameters of the URL; anything missing or invalid falls back to the default. */
type UrlParams = Partial<
  Record<
    'status' | 'driverId' | 'vehicleId' | 'from' | 'to' | 'score' | 'sort' | 'dir' | 'page',
    string | null
  >
>;

/** Score filter: the FR-17 risk bands, sent as minScore / maxScore (both included, scores have 2 decimals). */
export type ScoreBand = 'low' | 'medium' | 'high';
export const SCORE_BANDS: Readonly<Record<ScoreBand, { label: string; min: number; max: number }>> =
  {
    low: { label: 'Low risk (80 – 100)', min: 80, max: 100 },
    medium: { label: 'Medium risk (60 – 79.99)', min: 60, max: 79.99 },
    high: { label: 'High risk (below 60)', min: 0, max: 59.99 },
  };

const STATUS_TABS: readonly FilterTab[] = [
  { value: '', label: 'All' },
  { value: 'InProgress', label: 'In progress' },
  { value: 'Completed', label: 'Completed' },
];

const SORT_COLUMNS: readonly TripSortBy[] = ['startedAt', 'score', 'distanceKm'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Trips (FR-13). Drivers see their own trips; Admins and Safety Managers see every trip and can filter by driver.
 * Filters: status, vehicle, start date range (whole UTC days), score band. Sort: start time (default, newest
 * first), distance or score. Paged by the API, 10 per page.
 *
 * The whole view lives in the URL (`/trips?status=Completed&score=high&sort=score&page=2`), so it can be shared
 * and Back returns to it. `?vehicleId=` is also how the top-bar search opens a vehicle's trips. Each row opens the
 * trip details (`/trips/:id`, FR-14).
 */
@Component({
  selector: 'app-trips',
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
    RouterLink,
    ScorePill,
    Skeleton,
  ],
  templateUrl: './trips.html',
  styleUrl: './trips.css',
})
export class Trips implements OnInit {
  private readonly api = inject(TripsApi);
  private readonly vehiclesApi = inject(VehiclesApi);
  private readonly driversApi = inject(DriversApi);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // Query parameters of the URL, bound by the router (withComponentInputBinding).
  readonly status = input<string>();
  readonly driverId = input<string>();
  readonly vehicleId = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly score = input<string>();
  readonly sort = input<string>();
  readonly dir = input<string>();
  readonly page = input<string>();

  protected readonly isStaff = computed(() => this.auth.role() !== 'Driver');
  protected readonly statusTabs = STATUS_TABS;
  protected readonly statusLabels = TRIP_STATUS_LABELS;
  protected readonly scoreBands = Object.entries(SCORE_BANDS) as [
    ScoreBand,
    (typeof SCORE_BANDS)[ScoreBand],
  ][];

  protected readonly vehicles = signal<VehicleDto[]>([]);
  /** [id, name] of every driver, for the staff driver filter. */
  protected readonly drivers = signal<[number, string][]>([]);

  protected readonly statusFilter = computed<TripStatus | ''>(() => {
    const value = this.status();
    return value === 'InProgress' || value === 'Completed' ? value : '';
  });
  protected readonly driverFilter = computed(() =>
    this.isStaff() ? positiveId(this.driverId()) : null,
  );
  protected readonly vehicleFilter = computed(() => positiveId(this.vehicleId()));
  protected readonly fromFilter = computed(() => validDate(this.from()));
  protected readonly toFilter = computed(() => validDate(this.to()));
  protected readonly scoreFilter = computed<ScoreBand | ''>(() => {
    const value = this.score() as ScoreBand;
    return value in SCORE_BANDS ? value : '';
  });
  /** Default: start time, newest first. */
  protected readonly sortBy = computed<TripSortBy>(() => {
    const value = this.sort() as TripSortBy;
    return SORT_COLUMNS.includes(value) ? value : 'startedAt';
  });
  protected readonly sortDirection = computed<'asc' | 'desc'>(() =>
    this.dir() === 'asc' ? 'asc' : 'desc',
  );
  protected readonly pageNumber = computed(() => {
    const value = Number.parseInt(this.page() ?? '', 10);
    return Number.isFinite(value) && value > 1 ? value : 1;
  });

  protected readonly hasFilters = computed(
    () =>
      !!this.statusFilter() ||
      this.driverFilter() !== null ||
      this.vehicleFilter() !== null ||
      !!this.fromFilter() ||
      !!this.toFilter() ||
      !!this.scoreFilter(),
  );
  /** A start date after the end date: the API would answer 400, so the page says so itself. */
  protected readonly dateRangeError = computed(() => {
    const from = this.fromFilter();
    const to = this.toFilter();
    return from && to && from > to ? 'The From date must be on or before the To date.' : '';
  });

  private readonly query = computed<TripQuery>(() => {
    const band = this.scoreFilter() ? SCORE_BANDS[this.scoreFilter() as ScoreBand] : null;
    return {
      status: this.statusFilter() || undefined,
      driverId: this.driverFilter() ?? undefined,
      vehicleId: this.vehicleFilter() ?? undefined,
      from: this.fromFilter() || undefined,
      to: this.toFilter() || undefined,
      minScore: band?.min,
      maxScore: band?.max,
      sortBy: this.sortBy(),
      sortDirection: this.sortDirection(),
      page: this.pageNumber(),
      pageSize: TRIPS_PAGE_SIZE,
    };
  });

  /** Bumped by "Try again" to load the same page once more. */
  private readonly reloads = signal(0);

  /** The API answer for the current query; a new query cancels the request still on its way. */
  protected readonly state = toSignal(
    toObservable(
      computed(() => ({
        query: this.query(),
        invalid: !!this.dateRangeError(),
        reload: this.reloads(),
      })),
    ).pipe(
      switchMap(({ query, invalid }) =>
        invalid
          ? of<LoadState>({ status: 'error', message: this.dateRangeError() })
          : this.api.list(query).pipe(
              map((result): LoadState => ({ status: 'ready', result })),
              catchError((error: unknown) =>
                of<LoadState>({ status: 'error', message: apiErrorMessage(error) }),
              ),
              startWith<LoadState>({ status: 'loading' }),
            ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState },
  );

  /** The last page received: kept on screen (dimmed) while the next one loads. */
  protected readonly result = linkedSignal<LoadState, PagedResult<TripDto> | null>({
    source: this.state,
    computation: (state, previous) => {
      if (state.status === 'ready') {
        return state.result;
      }
      return state.status === 'loading' ? (previous?.value ?? null) : null;
    },
  });

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly error = computed(() => {
    const state = this.state();
    return state.status === 'error' ? state.message : null;
  });

  /** Loads the filter options once Angular has created the component. */
  ngOnInit(): void {
    this.vehiclesApi.list({ pageSize: 100, sortBy: 'plateNumber' }).subscribe({
      next: (page) => this.vehicles.set(page.items),
      error: () => this.vehicles.set([]),
    });
    if (this.isStaff()) {
      this.driversApi.list({ pageSize: 100, sortBy: 'name' }).subscribe({
        next: (page) => this.drivers.set(page.items.map((d) => [d.id, d.fullName])),
        error: () => this.drivers.set([]),
      });
    }
  }

  protected duration(trip: TripDto): string {
    return formatDuration(trip.startedAt, trip.endedAt);
  }

  protected onStatusChange(value: string): void {
    this.navigate({ status: value || null, page: null });
  }

  /** A select or date field changed: an empty value removes the filter. */
  protected setFilter(
    name: 'driverId' | 'vehicleId' | 'from' | 'to' | 'score',
    value: string,
  ): void {
    this.navigate({ [name]: value || null, page: null });
  }

  /** A click on a column header: the same column flips the order, another column starts with the highest. */
  protected sortOn(column: TripSortBy): void {
    const direction = column === this.sortBy() && this.sortDirection() === 'desc' ? 'asc' : 'desc';
    this.navigate({
      sort: column === 'startedAt' ? null : column,
      dir: direction === 'desc' ? null : direction,
      page: null,
    });
  }

  protected ariaSort(column: TripSortBy): 'ascending' | 'descending' | 'none' {
    if (column !== this.sortBy()) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  protected onPageChange(page: number): void {
    this.navigate({ page: page > 1 ? String(page) : null });
  }

  protected clearFilters(): void {
    this.navigate({
      status: null,
      driverId: null,
      vehicleId: null,
      from: null,
      to: null,
      score: null,
      page: null,
    });
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }

  /** Writes the view into the URL; the inputs above then change and the list reloads. Null removes a parameter. */
  private navigate(params: UrlParams): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
    });
  }
}

/** A positive whole number from the URL, or null. */
function positiveId(value: string | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** A yyyy-MM-dd date from the URL, or "". */
function validDate(value: string | undefined): string {
  return value && DATE_PATTERN.test(value) && !Number.isNaN(Date.parse(value)) ? value : '';
}
