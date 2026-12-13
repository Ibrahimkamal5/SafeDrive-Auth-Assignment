import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, map, of, startWith, switchMap } from 'rxjs';
import { Avatar } from '../../components/ui/avatar/avatar';
import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { FilterTab, FilterTabs } from '../../components/ui/filter-tabs/filter-tabs';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { RowMenu, RowMenuItem } from '../../components/ui/row-menu/row-menu';
import { SearchBox } from '../../components/ui/search-box/search-box';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { Tone } from '../../helpers/format';
import { PagedResult } from '../../models/api.models';
import {
  ROLES,
  ROLE_LABELS,
  Role,
  USER_STATUS_FILTERS,
  UserDto,
  UserQuery,
  UserSortBy,
  UserStatusFilter,
} from '../../models/user.models';
import { StatusPipe } from '../../pipes/status-pipe';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toast';
import { UsersApi } from '../../services/users';

/** Rows per page. */
export const USERS_PAGE_SIZE = 10;

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; result: PagedResult<UserDto> }
  | { status: 'error'; message: string };

type UrlParams = Partial<
  Record<'search' | 'role' | 'status' | 'sort' | 'dir' | 'page', string | null>
>;

const ROLE_TABS: readonly FilterTab[] = [
  { value: '', label: 'All' },
  { value: 'Admin', label: 'Admins' },
  { value: 'SafetyManager', label: 'Safety Managers' },
  { value: 'Driver', label: 'Drivers' },
];

/** The options of the status filter ("" = every account). */
const STATUS_OPTIONS: readonly { value: UserStatusFilter | ''; label: string }[] = [
  { value: '', label: 'Any status' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'locked', label: 'Locked' },
];

/** Badge tone of each role. */
const ROLE_TONES: Record<Role, Tone> = {
  Admin: 'primary',
  SafetyManager: 'info',
  Driver: 'neutral',
};

/**
 * Users page for the Admin (FR-01, FR-02, FR-06): a server-side paged list of every account, searchable by name,
 * e-mail or phone, filtered by role and status and sorted by name, role or creation date.
 *
 * Each row has a menu to change the role, deactivate or reactivate the account and unlock it after failed
 * sign-ins. The Admin's own row has no menu: the API refuses those changes for the signed-in Admin.
 * The view lives in the URL (`/users?role=Driver&status=locked`), like the drivers page.
 */
@Component({
  selector: 'app-users',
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
    RouterLink,
    RowMenu,
    SearchBox,
    Skeleton,
    StatusPipe,
  ],
  templateUrl: './users.html',
  styleUrl: './users.css',
})
export class Users {
  private readonly api = inject(UsersApi);
  private readonly auth = inject(Auth);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // Query parameters of the URL, bound by the router (withComponentInputBinding).
  readonly search = input<string>();
  readonly role = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly dir = input<string>();
  readonly page = input<string>();

  protected readonly roleTabs = ROLE_TABS;
  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly roleTones = ROLE_TONES;

  protected readonly searchText = computed(() => (this.search() ?? '').trim());
  protected readonly roleFilter = computed<Role | ''>(() => {
    const value = this.role() as Role;
    return ROLES.includes(value) ? value : '';
  });
  protected readonly statusFilter = computed<UserStatusFilter | ''>(() => {
    const value = this.status() as UserStatusFilter;
    return USER_STATUS_FILTERS.includes(value) ? value : '';
  });
  /** Default: name, A to Z. */
  protected readonly sortBy = computed<UserSortBy>(() => {
    const value = this.sort() as UserSortBy;
    return value === 'role' || value === 'createdAt' || value === 'email' ? value : 'name';
  });
  protected readonly sortDirection = computed<'asc' | 'desc'>(() =>
    this.dir() === 'desc' ? 'desc' : 'asc',
  );
  protected readonly pageNumber = computed(() => {
    const value = Number.parseInt(this.page() ?? '', 10);
    return Number.isFinite(value) && value > 1 ? value : 1;
  });
  protected readonly hasFilters = computed(
    () => !!this.searchText() || !!this.roleFilter() || !!this.statusFilter(),
  );

  private readonly query = computed<UserQuery>(() => {
    const status = this.statusFilter();
    return {
      search: this.searchText(),
      role: this.roleFilter() || undefined,
      isActive: status === 'active' ? true : status === 'inactive' ? false : undefined,
      isLocked: status === 'locked' ? true : undefined,
      sortBy: this.sortBy(),
      sortDirection: this.sortDirection(),
      page: this.pageNumber(),
      pageSize: USERS_PAGE_SIZE,
    };
  });

  /** Bumped by "Try again" and after every change, to load the same page once more. */
  private readonly reloads = signal(0);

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

  /** The last page received: kept on screen (dimmed) while the next one loads. */
  protected readonly result = linkedSignal<LoadState, PagedResult<UserDto> | null>({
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

  /** The account a change is being saved for; its menu is disabled meanwhile. */
  protected readonly busyId = signal<number | null>(null);

  protected isMe(user: UserDto): boolean {
    return user.id === this.auth.user()?.id;
  }

  /** The row menu: unlock when locked, the other two roles, then deactivate or reactivate. */
  protected actionsFor(user: UserDto): RowMenuItem[] {
    const items: RowMenuItem[] = [];
    if (user.isLocked) {
      items.push({ id: 'unlock', label: 'Unlock account', icon: 'unlock' });
    }
    for (const role of ROLES) {
      if (role !== user.role) {
        items.push({ id: `role:${role}`, label: `Make ${ROLE_LABELS[role]}`, icon: 'shield' });
      }
    }
    items.push(
      user.isActive
        ? { id: 'deactivate', label: 'Deactivate', icon: 'lock', danger: true }
        : { id: 'activate', label: 'Reactivate', icon: 'check' },
    );
    return this.busyId() === user.id ? items.map((item) => ({ ...item, disabled: true })) : items;
  }

  protected async onAction(user: UserDto, action: string): Promise<void> {
    if (action === 'unlock') {
      this.save(user, this.api.unlock(user.id), `${user.fullName} can sign in again.`);
    } else if (action === 'activate') {
      this.save(user, this.api.changeStatus(user.id, true), `${user.fullName} was reactivated.`);
    } else if (action === 'deactivate') {
      const confirmed = await this.confirm.ask({
        title: `Deactivate ${user.fullName}?`,
        message: 'They can no longer sign in. You can reactivate the account at any time.',
        confirmLabel: 'Deactivate',
        tone: 'danger',
      });
      if (confirmed) {
        this.save(user, this.api.changeStatus(user.id, false), `${user.fullName} was deactivated.`);
      }
    } else if (action.startsWith('role:')) {
      const role = action.slice('role:'.length) as Role;
      const label = ROLE_LABELS[role];
      const lostLicence =
        user.role === 'Driver' && user.licenceNumber ? ' Their licence number is removed.' : '';
      const confirmed = await this.confirm.ask({
        title: `Make ${user.fullName} ${role === 'Admin' ? 'an' : 'a'} ${label}?`,
        message: `They get the new role the next time they sign in.${lostLicence}`,
        confirmLabel: `Make ${label}`,
      });
      if (confirmed) {
        this.save(
          user,
          this.api.changeRole(user.id, role),
          `${user.fullName} is now ${role === 'Admin' ? 'an' : 'a'} ${label}.`,
        );
      }
    }
  }

  protected onSearch(text: string): void {
    this.navigate({ search: text || null, page: null }, true);
  }

  protected onRoleChange(value: string): void {
    this.navigate({ role: value || null, page: null });
  }

  protected onStatusChange(value: string): void {
    this.navigate({ status: value || null, page: null });
  }

  /** A click on a column header: the same column flips the order, another column starts ascending. */
  protected sortOn(column: UserSortBy): void {
    const direction = column === this.sortBy() && this.sortDirection() === 'asc' ? 'desc' : 'asc';
    this.navigate({
      sort: column === 'name' ? null : column,
      dir: direction === 'asc' ? null : direction,
      page: null,
    });
  }

  protected ariaSort(column: UserSortBy): 'ascending' | 'descending' | 'none' {
    if (column !== this.sortBy()) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  protected onPageChange(page: number): void {
    this.navigate({ page: page > 1 ? String(page) : null });
  }

  protected clearFilters(): void {
    this.navigate({ search: null, role: null, status: null, page: null });
  }

  protected retry(): void {
    this.reloads.update((count) => count + 1);
  }

  /** Sends one change; on success the list reloads, so filters and sorting stay true. */
  private save(user: UserDto, request: Observable<UserDto>, success: string): void {
    this.busyId.set(user.id);
    request.subscribe({
      next: () => {
        this.busyId.set(null);
        this.toast.success(success);
        this.retry();
      },
      error: (error: unknown) => {
        this.busyId.set(null);
        this.toast.error(
          apiErrorMessage(error, 'The change could not be saved. Please try again.'),
        );
      },
    });
  }

  private navigate(params: UrlParams, replaceUrl = false): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
