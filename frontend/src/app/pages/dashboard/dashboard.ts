import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { EventBreakdownChart } from '../../components/reporting/event-breakdown-chart/event-breakdown-chart';
import { ScorecardExport } from '../../components/reporting/scorecard-export/scorecard-export';
import { WeeklyScoreChart } from '../../components/reporting/weekly-score-chart/weekly-score-chart';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { StatCard } from '../../components/ui/stat-card/stat-card';
import { formatScore } from '../../helpers/format';
import { reportLoadState } from '../../helpers/report-load-state';
import { DashboardApi } from '../../services/dashboard';

/**
 * Dashboard (Admin, Safety Manager; FR-25, FR-26): four fleet KPI cards, the fleet average score per week for the
 * last 8 weeks and the driving events by type for the last 30 days, each loaded on its own so one failure does not
 * hide the others, plus the fleet scorecard export (FR-28). Refresh reloads all three.
 */
@Component({
  selector: 'app-dashboard',
  imports: [
    ScorecardExport,
    EventBreakdownChart,
    WeeklyScoreChart,
    EmptyState,
    Icon,
    PageHeader,
    Panel,
    Skeleton,
    StatCard,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  private readonly api = inject(DashboardApi);
  private readonly refreshes = signal(0);
  private readonly refresh$ = toObservable(this.refreshes);
  protected readonly kpis = toSignal(
    this.refresh$.pipe(switchMap(() => reportLoadState(this.api.kpis()))),
    {
      initialValue: { status: 'loading' } as const,
    },
  );
  protected readonly weekly = toSignal(
    this.refresh$.pipe(switchMap(() => reportLoadState(this.api.weeklyFleetScore()))),
    {
      initialValue: { status: 'loading' } as const,
    },
  );
  protected readonly events = toSignal(
    this.refresh$.pipe(switchMap(() => reportLoadState(this.api.eventsByType()))),
    {
      initialValue: { status: 'loading' } as const,
    },
  );

  protected readonly loading = computed(() =>
    [this.kpis(), this.weekly(), this.events()].some((s) => s.status === 'loading'),
  );
  protected readonly weeklyPoints = computed(() => {
    const state = this.weekly();
    return state.status === 'ready'
      ? state.data.map(({ weekStart, averageScore }) => ({ weekStart, score: averageScore }))
      : [];
  });
  protected readonly formatScore = formatScore;

  protected refresh(): void {
    this.refreshes.update((count) => count + 1);
  }
}
