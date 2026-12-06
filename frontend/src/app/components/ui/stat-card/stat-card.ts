import { Component, computed, input } from '@angular/core';
import { Tone } from '../../../helpers/format';
import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

/**
 * A KPI card (#79): a label, a big value and a short hint, with an optional icon and trend.
 *
 *   <app-stat-card label="Active drivers" [value]="kpis.activeDrivers" icon="drivers" hint="Trip in the last 30 days" />
 *   <app-stat-card label="Fleet score" value="78.4" trend="3.1" trendDirection="up" hint="vs previous 30 days" />
 *
 * A trend going up is shown as good (green) unless [trendGood]="false"; use that for counts where less is better,
 * such as events or high-risk drivers.
 */
@Component({
  selector: 'app-stat-card',
  imports: [Icon],
  templateUrl: './stat-card.html',
  styleUrl: './stat-card.css',
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input<string | number | null | undefined>(null);
  readonly hint = input<string>();
  readonly icon = input<IconName>();
  readonly tone = input<Tone>('primary');
  readonly trend = input<string>();
  readonly trendDirection = input<'up' | 'down'>('up');
  /** Whether the trend direction is good news; defaults to "up is good". */
  readonly trendGood = input<boolean | undefined>(undefined);
  readonly loading = input(false);

  protected readonly display = computed(() => {
    const value = this.value();
    return value === null || value === undefined || value === '' ? '—' : String(value);
  });

  protected readonly trendClass = computed(() => {
    const good = this.trendGood() ?? true;
    const positive = this.trendDirection() === 'up' ? good : !good;
    return positive ? 'trend-good' : 'trend-bad';
  });
}
