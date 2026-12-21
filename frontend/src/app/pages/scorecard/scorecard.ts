import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { BadgeShelf } from '../../components/reporting/badge-shelf/badge-shelf';
import { EventBreakdownChart } from '../../components/reporting/event-breakdown-chart/event-breakdown-chart';
import { ScorecardExport } from '../../components/reporting/scorecard-export/scorecard-export';
import { WeeklyScoreChart } from '../../components/reporting/weekly-score-chart/weekly-score-chart';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Gauge } from '../../components/ui/gauge/gauge';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { RiskBadge } from '../../components/ui/risk-badge/risk-badge';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { reportLoadState, ReportLoadState } from '../../helpers/report-load-state';
import type { DriverScorecardDto } from '../../models/scorecard.models';
import { ScorecardApi } from '../../services/scorecard';

/** Accept only positive integer IDs inside the backend's Int32 range. */
function parseDriverId(value: string): number | null {
  const id = Number(value);
  return /^\d+$/.test(value) && Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

/**
 * Scorecard (FR-27). `/scorecard` shows the signed-in driver's own scorecard (GET /api/scorecard/me);
 * `/drivers/:id` shows a driver's scorecard to staff (GET /api/scorecard/{id}). Both show the current score and
 * risk level, the score per week, the events by type and the scorecard export (FR-28).
 */
@Component({
  selector: 'app-scorecard',
  imports: [
    BadgeShelf,
    ScorecardExport,
    EventBreakdownChart,
    WeeklyScoreChart,
    EmptyState,
    Gauge,
    Icon,
    PageHeader,
    Panel,
    RiskBadge,
    RouterLink,
    Skeleton,
  ],
  templateUrl: './scorecard.html',
  styleUrl: './scorecard.css',
})
export class Scorecard {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ScorecardApi);
  private readonly refreshes = signal(0);

  // Only path parameters count; a query parameter must never switch /scorecard to a staff endpoint.
  protected readonly isStaffPage = computed(() => this.routeId() !== null);
  private readonly routeId = toSignal(this.route.paramMap.pipe(map((params) => params.get('id'))), {
    initialValue: this.route.snapshot.paramMap.get('id'),
  });

  protected readonly state = toSignal(
    combineLatest([
      this.route.paramMap.pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
      ),
      toObservable(this.refreshes),
    ]).pipe(
      switchMap(([rawId]) => {
        if (rawId === null) {
          return reportLoadState(this.api.mine());
        }
        const id = parseDriverId(rawId);
        if (id === null) {
          return of<ReportLoadState<DriverScorecardDto>>({
            status: 'error',
            message: 'Enter a valid driver ID.',
          });
        }
        return reportLoadState(this.api.forDriver(id));
      }),
    ),
    { initialValue: { status: 'loading' } as const },
  );

  protected refresh(): void {
    this.refreshes.update((count) => count + 1);
  }
}
