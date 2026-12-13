import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Avatar } from '../../components/ui/avatar/avatar';
import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { FilterTab, FilterTabs } from '../../components/ui/filter-tabs/filter-tabs';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { RiskBadge } from '../../components/ui/risk-badge/risk-badge';
import { ScorePill } from '../../components/ui/score-pill/score-pill';
import { SearchBox } from '../../components/ui/search-box/search-box';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { PagedResult } from '../../models/api.models';
import {
  DRIVER_RISK_FILTERS,
  DriverDto,
  DriverQuery,
  DriverRiskFilter,
  DriverSortBy,
} from '../../models/driver.models';
import { StatusPipe } from '../../pipes/status-pipe';
import { DriversApi } from '../../services/drivers';

/** Rows per page. */
export const DRIVERS_PAGE_SIZE = 10;

/** Where the list is while it talks to the API. */
type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; result: PagedResult<DriverDto> }
  | { status: 'error'; message: string };

/** Query-parameter values of the URL; anything missing or invalid falls back to the default. */
type UrlParams = Partial<Record<'search' | 'risk' | 'sort' | 'dir' | 'page', string | null>>;

/** The filter tabs above the table ("" = every driver). */
const RISK_TABS: readonly FilterTab[] = [
  { value: '', label: 'All' },
  { value: 'High', label: 'High risk' },
  { value: 'Medium', label: 'Medium' },
  { value: 'Low', label: 'Low' },
  { value: 'NoData', label: 'No data' },
];

/**
 * Drivers page for Admins and Safety Managers (FR-09): a server-side paged list of every driver with the 30-day
 * score and risk level, searchable by name, e-mail or licence, filtered by risk level and sorted by name or score.
 *
 * The search, filter, sort and page live in the URL (`/drivers?risk=High&sort=score&page=2`), so a view can be
 * bookmarked or shared and the Back button returns to it. Each driver opens their scorecard (`/drivers/:id`).
 */
@Component({
  selector: 'app-drivers',
  imports: [
    Avatar,
    Badge,
    DatePipe,
    EmptyState,
    FilterTabs,
    Icon,
    PageHeader,
    Pagination,
    Panel,
    RiskBadge,
    RouterLink,
    ScorePill,
    SearchBox,
    Skeleton,
    StatusPipe,
  ],
  templateUrl: './drivers.html',
  styleUrl: './drivers.css',
})
export class Drivers {
  private readonly api = inject(DriversApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // Query parameters of the URL, bound by the router (withComponentInputBinding).
  readonly search = input<string>();
  readonly risk = input<string>();
  readonly sort = input<string>();
  readonly dir = input<string>();
  readonly page = input<string>();

  protected readonly riskTabs = RISK_TABS;
  protected readonly pageSize = DRIVERS_PAGE_SIZE;

  protected readonly searchText = computed(() => (this.search() ?? '').trim());
  protected readonly riskFilter = computed<DriverRiskFilter | ''>(() => {
    const value = this.risk() as DriverRiskFilter;
    return DRIVER_RISK_FILTERS.includes(value) ? value : '';
  });
  /** Default: score, lowest first, so the drivers who need attention come first ("No data" last). */
  protected readonly sortBy = computed<DriverSortBy>(() =>
    this.sort() === 'name' ? 'name' : 'score',
  );
  protected readonly sortDirection = computed<'asc' | 'desc'>(() =>
    this.dir() === 'desc' ? 'desc' : 'asc',
  );
  protected readonly pageNumber = computed(() => {
    const value = Number.parseInt(this.page() ?? '', 10);
    return Number.isFinite(value) && value > 1 ? value : 1;
  });
  protected readonly hasFilters = computed(() => !!this.searchText() || !!this.riskFilter());

  private readonly query = computed<DriverQuery>(() => ({
    search: this.searchText(),
    riskLevel: this.riskFilter() || undefined,
    sortBy: this.sortBy(),
    sortDirection: this.sortDirection(),
    page: this.pageNumber(),
    pageSize: DRIVERS_PAGE_SIZE,
  }));

  /** Bumped by "Try again" to load the same page once more. */
  private readonly reloads = signal(0);

  /** The API answer for the current query; a new query cancels the request still on its way. */
  protected readonly state = toSignal(
    toObservable(computed(() => ({ query: this.query(), reload: this.reloads() }))).pipe(
      switchMap(({ query }) =>
        this.api.list(query).pipe(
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

  /** The last page received: kept on screen (dimmed) while the next one loads, instead of a skeleton. */
  protected readonly result = linkedSignal<LoadState, PagedResult<DriverDto> | null>({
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

  protected onSearch(text: string): void {
    // Typing replaces the history entry instead of adding one per search.
    this.navigate({ search: text || null, page: null }, true);
  }

  protected onRiskChange(value: string): void {
    this.navigate({ risk: value || null, page: null });
  }

  /** A click on a column header: the same column flips the order, another column starts ascending. */
  protected sortOn(column: DriverSortBy): void {
    const direction = column === this.sortBy() && this.sortDirection() === 'asc' ? 'desc' : 'asc';
    this.navigate({
      sort: column === 'score' ? null : column,
      dir: direction === 'asc' ? null : direction,
      page: null,
    });
  }

  protected ariaSort(column: DriverSortBy): 'ascending' | 'descending' | 'none' {
    if (column !== this.sortBy()) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  protected onPageChange(page: number): void {
    this.navigate({ page: page > 1 ? String(page) : null });
  }

  protected clearFilters(): void {
    this.navigate({ search: null, risk: null, page: null });
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }

  /** Writes the view into the URL; the inputs above then change and the list reloads. Null removes a parameter. */
  private navigate(params: UrlParams, replaceUrl = false): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
