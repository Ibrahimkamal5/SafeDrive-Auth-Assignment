import { Component, computed, inject, signal } from '@angular/core';
import { Avatar } from '../../components/ui/avatar/avatar';
import { Badge } from '../../components/ui/badge/badge';
import { Donut, DonutSegment } from '../../components/ui/donut/donut';
import { FilterTab, FilterTabs } from '../../components/ui/filter-tabs/filter-tabs';
import { Gauge } from '../../components/ui/gauge/gauge';
import { RowMenu, RowMenuItem } from '../../components/ui/row-menu/row-menu';
import { Sparkline } from '../../components/ui/sparkline/sparkline';
import { Switch } from '../../components/ui/switch/switch';
import { TrendChart, TrendPoint } from '../../components/ui/trend-chart/trend-chart';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Icon } from '../../components/ui/icon/icon';
import { ICONS, IconName } from '../../components/ui/icon/icons';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { RiskBadge } from '../../components/ui/risk-badge/risk-badge';
import { ScorePill } from '../../components/ui/score-pill/score-pill';
import { SearchBox } from '../../components/ui/search-box/search-box';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { StatCard } from '../../components/ui/stat-card/stat-card';
import { riskLevelOf } from '../../helpers/format';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toast';

/** Sample rows for the table example; not real data. */
const SAMPLE_DRIVERS = [
  { name: 'Sample Driver A', vehicle: 'VAN-01', score: 91.4, active: true },
  { name: 'Sample Driver B', vehicle: 'TRK-07', score: 72.0, active: true },
  { name: 'Sample Driver C', vehicle: 'CAR-12', score: 54.6, active: true },
  { name: 'Sample Driver D', vehicle: 'VAN-03', score: null, active: false },
];

/** Sample weekly values for the chart examples; not real data. */
const SAMPLE_WEEKS: TrendPoint[] = [74.2, 75.1, 74.8, 76.0, 76.9, 77.4, null, 78.4].map(
  (value, i) => ({
    label: `Week ${i + 1}`,
    value,
  }),
);
const SAMPLE_EVENTS: TrendPoint[] = [41, 36, 44, 39, 33, 35, 30, 28].map((value, i) => ({
  label: `Week ${i + 1}`,
  value,
}));

/**
 * Reference page for the shared UI kit (#79): every component with the inputs it takes, so each feature page is
 * built from the same pieces. Open /ui-kit while signed in. It is not linked from the sidebar.
 */
@Component({
  selector: 'app-ui-kit',
  imports: [
    Avatar,
    Badge,
    EmptyState,
    Icon,
    Donut,
    FilterTabs,
    Gauge,
    PageHeader,
    RowMenu,
    Sparkline,
    Switch,
    TrendChart,
    Pagination,
    Panel,
    RiskBadge,
    ScorePill,
    SearchBox,
    Skeleton,
    StatCard,
  ],
  templateUrl: './ui-kit.html',
  styleUrl: './ui-kit.css',
})
export class UiKit {
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly icons = Object.keys(ICONS) as IconName[];
  protected readonly page = signal(1);
  protected readonly term = signal('');
  protected readonly loading = signal(false);
  protected readonly filter = signal('all');
  protected readonly series = signal('score');
  protected readonly active = signal(
    new Set(SAMPLE_DRIVERS.filter((d) => d.active).map((d) => d.name)),
  );

  protected readonly weeks = SAMPLE_WEEKS;
  protected readonly weeklyEvents = SAMPLE_EVENTS;
  protected readonly sparkValues = [54.2, 55.0, 54.1, 56.3, 57.1, 56.8, 58.4, 59.6];
  protected readonly seriesTabs: FilterTab[] = [
    { value: 'score', label: 'Score' },
    { value: 'events', label: 'Events' },
  ];
  protected readonly riskSegments: DonutSegment[] = [
    { label: 'Low', value: 15, tone: 'success' },
    { label: 'Medium', value: 6, tone: 'warning' },
    { label: 'High', value: 3, tone: 'danger' },
  ];
  protected readonly rowActions: RowMenuItem[] = [
    { id: 'edit', label: 'Edit', icon: 'edit' },
    { id: 'unlock', label: 'Unlock', icon: 'unlock', disabled: true },
    { id: 'deactivate', label: 'Deactivate', icon: 'trash', danger: true },
  ];

  protected readonly filterTabs = computed<FilterTab[]>(() => [
    { value: 'all', label: 'All', count: SAMPLE_DRIVERS.length },
    { value: 'active', label: 'Active', count: this.active().size },
    { value: 'inactive', label: 'Deactivated', count: SAMPLE_DRIVERS.length - this.active().size },
  ]);

  protected readonly drivers = computed(() => {
    const term = this.term().toLowerCase();
    const filter = this.filter();
    const active = this.active();
    return SAMPLE_DRIVERS.filter((d) => d.name.toLowerCase().includes(term))
      .filter((d) => filter === 'all' || (filter === 'active') === active.has(d.name))
      .map((d) => ({ ...d, risk: riskLevelOf(d.score), active: active.has(d.name) }));
  });

  protected showToast(kind: 'success' | 'error' | 'info'): void {
    const messages = {
      success: 'Vehicle saved.',
      error: 'Could not delete the vehicle. Try again.',
      info: 'The weekly scorecards are being sent.',
    };
    this.toast[kind](messages[kind]);
  }

  protected async askConfirm(): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'Deactivate this vehicle?',
      message: 'It will no longer be offered for new trips. You can activate it again later.',
      confirmLabel: 'Deactivate',
      tone: 'danger',
    });
    this.toast.info(confirmed ? 'Confirmed.' : 'Cancelled.');
  }

  protected setActive(name: string, isActive: boolean): void {
    const apply = (value: boolean) =>
      this.active.update((set) => {
        const next = new Set(set);
        if (value) {
          next.add(name);
        } else {
          next.delete(name);
        }
        return next;
      });
    apply(isActive);
    this.toast.success(`${name} is now ${isActive ? 'active' : 'deactivated'}.`, {
      label: 'Undo',
      run: () => apply(!isActive),
    });
  }

  protected onRowAction(name: string, action: string): void {
    this.toast.info(`${action} · ${name}`);
  }

  protected toggleLoading(): void {
    this.loading.update((v) => !v);
  }
}
