import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { apiErrorMessage } from '../../../helpers/api-error';
import { formatScore } from '../../../helpers/format';
import { SearchResult } from '../../../models/shell.models';
import { Auth } from '../../../services/auth';
import { SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH, SearchApi } from '../../../services/search';
import { Icon } from '../../ui/icon/icon';
import { IconName } from '../../ui/icon/icons';
import { RiskBadge } from '../../ui/risk-badge/risk-badge';

/** One line of the results list, with where it leads. */
interface SearchOption {
  key: string;
  group: 'Drivers' | 'Trips' | 'Vehicles';
  icon: IconName;
  title: string;
  detail: string;
  risk?: string | null;
  url: string;
  query?: Record<string, string | number>;
}

/** Wait after the last key press before asking the API. */
export const SEARCH_DEBOUNCE_MS = 250;

/**
 * The search box of the top bar (#82, API #81). Staff find drivers, trips and vehicles; a driver finds their own
 * trips. Results are grouped; arrow keys move, Enter opens, Escape closes. Press "/" anywhere to jump into the box.
 */
@Component({
  selector: 'app-global-search',
  imports: [Icon, RiskBadge],
  templateUrl: './global-search.html',
  styleUrl: './global-search.css',
  host: {
    '(document:keydown)': 'onDocumentKey($event)',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class GlobalSearch {
  private readonly api = inject(SearchApi);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly terms = new Subject<string>();

  protected readonly maxLength = SEARCH_MAX_LENGTH;
  protected readonly text = signal('');
  protected readonly open = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<SearchResult | null>(null);
  protected readonly activeIndex = signal(-1);

  protected readonly isDriver = computed(() => this.auth.role() === 'Driver');
  protected readonly placeholder = computed(() =>
    this.isDriver() ? 'Search my trips…' : 'Search drivers, trips, vehicles…',
  );

  /** The results as one flat list, in display order, for keyboard navigation. */
  protected readonly options = computed<SearchOption[]>(() => {
    const result = this.result();
    if (!result) {
      return [];
    }
    const isAdmin = this.auth.role() === 'Admin';
    return [
      ...result.drivers.map<SearchOption>((d) => ({
        key: `d${d.id}`,
        group: 'Drivers',
        icon: 'user',
        title: d.fullName,
        detail: [d.email, d.licenceNumber].filter(Boolean).join(' · '),
        risk: d.riskLevel ?? 'No data',
        url: `/drivers/${d.id}`,
      })),
      ...result.trips.map<SearchOption>((t) => ({
        key: `t${t.id}`,
        group: 'Trips',
        icon: 'trips',
        title: `Trip #${t.id} · ${t.plateNumber}`,
        detail: [
          this.isDriver() ? null : t.driverName,
          t.status === 'InProgress' ? 'In progress' : `Score ${formatScore(t.score)}`,
        ]
          .filter(Boolean)
          .join(' · '),
        url: `/trips/${t.id}`,
      })),
      // The vehicles page is for Admins; a Safety Manager opens the vehicle's trips instead.
      ...result.vehicles.map<SearchOption>((v) => ({
        key: `v${v.id}`,
        group: 'Vehicles',
        icon: 'vehicles',
        title: v.plateNumber,
        detail: `${v.model} · ${v.type}`,
        url: isAdmin ? '/vehicles' : '/trips',
        query: (isAdmin ? { search: v.plateNumber } : { vehicleId: v.id }) as Record<
          string,
          string | number
        >,
      })),
    ];
  });

  protected readonly groups = computed(() => {
    const groups: { name: string; items: { option: SearchOption; index: number }[] }[] = [];
    this.options().forEach((option, index) => {
      let group = groups.find((g) => g.name === option.group);
      if (!group) {
        group = { name: option.group, items: [] };
        groups.push(group);
      }
      group.items.push({ option, index });
    });
    return groups;
  });

  protected readonly tooShort = computed(() => this.text().trim().length < SEARCH_MIN_LENGTH);

  constructor() {
    this.terms
      .pipe(
        map((t) => t.trim()),
        debounceTime(SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        tap(() => this.error.set(null)),
        switchMap((term) => {
          if (term.length < SEARCH_MIN_LENGTH) {
            this.loading.set(false);
            return of(null);
          }
          this.loading.set(true);
          return this.api.search(term).pipe(
            catchError((error: unknown) => {
              this.error.set(apiErrorMessage(error));
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((result) => {
        this.loading.set(false);
        this.result.set(result);
        this.activeIndex.set(result && this.options().length ? 0 : -1);
      });
  }

  protected onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.text.set(value);
    this.open.set(true);
    this.terms.next(value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.options().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open.set(true);
        if (count) {
          this.activeIndex.update((i) => (i + 1) % count);
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count) {
          this.activeIndex.update((i) => (i <= 0 ? count - 1 : i - 1));
        }
        break;
      case 'Enter': {
        const option = this.options()[this.activeIndex()];
        if (option) {
          event.preventDefault();
          this.choose(option);
        }
        break;
      }
      case 'Escape':
        this.close();
        this.input().nativeElement.blur();
        break;
    }
  }

  protected choose(option: SearchOption): void {
    this.close();
    this.text.set('');
    this.result.set(null);
    this.terms.next('');
    this.input().nativeElement.value = '';
    void this.router.navigate([option.url], { queryParams: option.query });
  }

  protected clear(): void {
    this.text.set('');
    this.result.set(null);
    this.terms.next('');
    this.input().nativeElement.focus();
  }

  protected close(): void {
    this.open.set(false);
  }

  /** "/" focuses the box, unless the user is already typing somewhere. */
  protected onDocumentKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const typing =
      !!target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);
    if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      this.input().nativeElement.focus();
      this.open.set(true);
    }
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }
}
