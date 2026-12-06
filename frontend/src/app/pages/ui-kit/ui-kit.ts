import { Component, computed, inject, signal } from '@angular/core';
import { Avatar } from '../../components/ui/avatar/avatar';
import { Badge } from '../../components/ui/badge/badge';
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
  { name: 'Sample Driver A', vehicle: 'VAN-01', score: 91.4 },
  { name: 'Sample Driver B', vehicle: 'TRK-07', score: 72.0 },
  { name: 'Sample Driver C', vehicle: 'CAR-12', score: 54.6 },
  { name: 'Sample Driver D', vehicle: 'VAN-03', score: null },
];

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
    PageHeader,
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

  protected readonly drivers = computed(() => {
    const term = this.term().toLowerCase();
    return SAMPLE_DRIVERS.filter((d) => d.name.toLowerCase().includes(term)).map((d) => ({
      ...d,
      risk: riskLevelOf(d.score),
    }));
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

  protected toggleLoading(): void {
    this.loading.update((v) => !v);
  }
}
