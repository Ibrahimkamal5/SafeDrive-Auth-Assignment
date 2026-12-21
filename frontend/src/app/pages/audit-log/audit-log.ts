import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Avatar } from '../../components/ui/avatar/avatar';
import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { AuditDetail, describeAuditDetails } from '../../helpers/audit-details';
import type { PagedResult } from '../../models/api.models';
import {
  AUDIT_ACTIONS,
  AUDIT_ACTION_INFO,
  AUDIT_ENTITY_INFO,
  AuditAction,
  AuditActorDto,
  AuditLogDto,
  AuditLogQuery,
} from '../../models/audit-log.models';
import { ROLE_LABELS } from '../../models/user.models';
import { AuditLogsApi } from '../../services/audit-logs';

/** Rows per page. */
export const AUDIT_PAGE_SIZE = 15;

/** The value of the user filter for changes made by background jobs. */
export const SYSTEM_ACTOR = 'system';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; result: PagedResult<AuditLogDto> }
  | { status: 'error'; message: string };

type UrlParams = Partial<Record<'user' | 'action' | 'from' | 'to' | 'page', string | null>>;

/** A row with its details already turned into readable lines. */
interface AuditRow extends AuditLogDto {
  lines: AuditDetail[];
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-21" + days → ISO start of that UTC day. */
function startOfUtcDay(date: string, addDays = 0): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + addDays);
  return day.toISOString();
}

/**
 * Audit log page for the Admin (brief §10.1, extra feature): every role change, account (de)activation, score rule
 * change, dispute decision and coaching session change, newest first, with who made it and what changed.
 *
 * Filters by user (or "System" for background jobs), action and date range; the view lives in the URL
 * (`/audit-log?action=RoleChanged&from=2026-12-01`) like the users page, and paging is done by the API.
 */
@Component({
  selector: 'app-audit-log',
  imports: [
    Avatar,
    Badge,
    DatePipe,
    EmptyState,
    Icon,
    PageHeader,
    Pagination,
    Panel,
    RouterLink,
    Skeleton,
  ],
  templateUrl: './audit-log.html',
  styleUrl: './audit-log.css',
})
export class AuditLog {
  private readonly api = inject(AuditLogsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // Query parameters of the URL, bound by the router (withComponentInputBinding).
  readonly user = input<string>();
  readonly action = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly page = input<string>();

  protected readonly actions = AUDIT_ACTIONS;
  protected readonly actionInfo = AUDIT_ACTION_INFO;
  protected readonly entityInfo = AUDIT_ENTITY_INFO;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly systemActor = SYSTEM_ACTOR;

  /** The users who appear in the log; an empty list if it cannot be loaded (the filter then offers "System" only). */
  protected readonly actors = toSignal(
    this.api.actors().pipe(catchError(() => of<AuditActorDto[]>([]))),
    { initialValue: [] as AuditActorDto[] },
  );

  protected readonly userFilter = computed(() => {
    const value = this.user() ?? '';
    return value === SYSTEM_ACTOR || /^\d+$/.test(value) ? value : '';
  });
  protected readonly actionFilter = computed<AuditAction | ''>(() => {
    const value = this.action() as AuditAction;
    return AUDIT_ACTIONS.includes(value) ? value : '';
  });
  protected readonly fromDate = computed(() =>
    DATE_ONLY.test(this.from() ?? '') ? this.from()! : '',
  );
  protected readonly toDate = computed(() => (DATE_ONLY.test(this.to() ?? '') ? this.to()! : ''));
  protected readonly pageNumber = computed(() => {
    const value = Number.parseInt(this.page() ?? '', 10);
    return Number.isFinite(value) && value > 1 ? value : 1;
  });
  protected readonly hasFilters = computed(
    () => !!this.userFilter() || !!this.actionFilter() || !!this.fromDate() || !!this.toDate(),
  );
  /** A "to" date before the "from" date: nothing is sent and the form says why. */
  protected readonly rangeError = computed(() =>
    this.fromDate() && this.toDate() && this.toDate() < this.fromDate()
      ? 'The end date must be on or after the start date.'
      : null,
  );

  private readonly query = computed<AuditLogQuery>(() => {
    const user = this.userFilter();
    return {
      userId: user && user !== SYSTEM_ACTOR ? Number(user) : undefined,
      systemOnly: user === SYSTEM_ACTOR ? true : undefined,
      action: this.actionFilter() || undefined,
      // The dates are whole days: from the start of "from" to the end of "to" (UTC).
      from: this.fromDate() ? startOfUtcDay(this.fromDate()) : undefined,
      to: this.toDate() ? startOfUtcDay(this.toDate(), 1) : undefined,
      page: this.pageNumber(),
      pageSize: AUDIT_PAGE_SIZE,
    };
  });

  /** Bumped by "Try again" to load the same page once more. */
  private readonly reloads = signal(0);

  protected readonly state = toSignal(
    toObservable(
      computed(() => ({
        query: this.query(),
        invalid: !!this.rangeError(),
        reload: this.reloads(),
      })),
    ).pipe(
      switchMap(({ query, invalid }) =>
        invalid
          ? of<LoadState>({
              status: 'ready',
              result: {
                items: [],
                page: 1,
                pageSize: AUDIT_PAGE_SIZE,
                totalCount: 0,
                totalPages: 0,
                hasNextPage: false,
                hasPreviousPage: false,
              },
            })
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
  protected readonly result = linkedSignal<LoadState, PagedResult<AuditLogDto> | null>({
    source: this.state,
    computation: (state, previous) => {
      if (state.status === 'ready') {
        return state.result;
      }
      return state.status === 'loading' ? (previous?.value ?? null) : null;
    },
  });

  protected readonly rows = computed<AuditRow[]>(() =>
    (this.result()?.items ?? []).map((item) => ({
      ...item,
      lines: describeAuditDetails(item.details),
    })),
  );

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly error = computed(() => {
    const state = this.state();
    return state.status === 'error' ? state.message : null;
  });

  /** "Driving event #12". */
  protected recordLabel(row: AuditLogDto): string {
    return `${this.entityInfo[row.entityName]?.label ?? row.entityName} #${row.entityId}`;
  }

  protected onUserChange(value: string): void {
    this.navigate({ user: value || null, page: null });
  }

  protected onActionChange(value: string): void {
    this.navigate({ action: value || null, page: null });
  }

  protected onFromChange(value: string): void {
    this.navigate({ from: value || null, page: null });
  }

  protected onToChange(value: string): void {
    this.navigate({ to: value || null, page: null });
  }

  protected onPageChange(page: number): void {
    this.navigate({ page: page > 1 ? String(page) : null });
  }

  protected clearFilters(): void {
    this.navigate({ user: null, action: null, from: null, to: null, page: null });
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }

  private navigate(params: UrlParams): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
    });
  }
}
