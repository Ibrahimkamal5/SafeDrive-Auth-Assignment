import { Component, computed, inject, input } from '@angular/core';
import type { ChartConfiguration } from 'chart.js';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { baseChartOptions, chartPalette } from '../../../helpers/chart-theme';
import { formatScore } from '../../../helpers/format';
import type { WeeklyScorePoint } from '../../../models/dashboard.models';
import { ThemeService } from '../../../services/theme';

const weekLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/**
 * Weekly score line chart (Chart.js through ng2-charts). The score axis is fixed at 0–100 so weeks and drivers
 * compare fairly, and a week without trips is a gap in the line, not a zero. The values are also listed in a table
 * for screen readers and for exact numbers.
 */
@Component({
  selector: 'app-weekly-score-chart',
  imports: [BaseChartDirective],
  providers: [provideCharts(withDefaultRegisterables())],
  templateUrl: './weekly-score-chart.html',
  styleUrl: './weekly-score-chart.css',
})
export class WeeklyScoreChart {
  private readonly theme = inject(ThemeService);

  readonly points = input.required<readonly WeeklyScorePoint[]>();
  readonly seriesLabel = input('Weekly score');

  protected readonly formatScore = formatScore;
  protected readonly hasData = computed(() => this.points().some((p) => p.score !== null));

  readonly chartData = computed<ChartConfiguration<'line'>['data']>(() => {
    const palette = chartPalette(this.theme.isDark());
    return {
      labels: this.points().map((p) => weekLabel.format(new Date(`${p.weekStart}T00:00:00Z`))),
      datasets: [
        {
          label: this.seriesLabel(),
          data: this.points().map((p) => p.score),
          spanGaps: false,
          borderColor: palette.primary,
          backgroundColor: palette.primarySoft,
          fill: 'origin',
          borderWidth: 2,
          tension: 0.35,
          // Monotone curves never bend above or below the real weekly values.
          cubicInterpolationMode: 'monotone',
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: palette.primary,
          pointBorderColor: palette.surface,
          pointBorderWidth: 2,
        },
      ],
    };
  });

  readonly chartOptions = computed<ChartConfiguration<'line'>['options']>(() => {
    const palette = chartPalette(this.theme.isDark());
    const base = baseChartOptions(palette) as ChartConfiguration<'line'>['options'];
    return {
      ...base,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        ...base?.plugins,
        tooltip: {
          ...base?.plugins?.tooltip,
          callbacks: {
            label: (item) => `${this.seriesLabel()}: ${formatScore(item.parsed.y)}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: palette.muted } },
        y: {
          min: 0,
          max: 100,
          ticks: { stepSize: 25, color: palette.muted },
          grid: { color: palette.grid },
          border: { display: false },
        },
      },
    };
  });
}
