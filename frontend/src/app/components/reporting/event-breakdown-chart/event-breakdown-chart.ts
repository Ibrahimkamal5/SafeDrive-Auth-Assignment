import { Component, computed, inject, input } from '@angular/core';
import type { ChartConfiguration } from 'chart.js';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { baseChartOptions, chartPalette } from '../../../helpers/chart-theme';
import type { EventTypeCountDto } from '../../../models/dashboard.models';
import { EVENT_TYPE_LABELS } from '../../../models/live-event.models';
import { ThemeService } from '../../../services/theme';

/**
 * Driving events by type as a horizontal bar chart (Chart.js through ng2-charts). Horizontal bars keep every
 * category name readable on narrow screens; the exact counts are also listed in a table.
 */
@Component({
  selector: 'app-event-breakdown-chart',
  imports: [BaseChartDirective],
  providers: [provideCharts(withDefaultRegisterables())],
  templateUrl: './event-breakdown-chart.html',
  styleUrl: './event-breakdown-chart.css',
})
export class EventBreakdownChart {
  private readonly theme = inject(ThemeService);

  readonly events = input.required<readonly EventTypeCountDto[]>();

  protected readonly total = computed(() =>
    this.events().reduce((sum, event) => sum + event.count, 0),
  );
  protected readonly rows = computed(() =>
    this.events().map((event) => ({
      ...event,
      label: EVENT_TYPE_LABELS[event.type] ?? event.type,
    })),
  );
  /** Room for every bar, so a long list never squeezes the bars together. */
  protected readonly height = computed(() => Math.max(160, this.events().length * 44 + 32));

  readonly chartData = computed<ChartConfiguration<'bar'>['data']>(() => {
    const palette = chartPalette(this.theme.isDark());
    return {
      labels: this.rows().map((row) => row.label),
      datasets: [
        {
          label: 'Events',
          data: this.rows().map((row) => row.count),
          backgroundColor: palette.primary,
          hoverBackgroundColor: palette.primary,
          borderRadius: 4,
          borderSkipped: 'start',
          maxBarThickness: 22,
        },
      ],
    };
  });

  readonly chartOptions = computed<ChartConfiguration<'bar'>['options']>(() => {
    const palette = chartPalette(this.theme.isDark());
    const base = baseChartOptions(palette) as ChartConfiguration<'bar'>['options'];
    return {
      ...base,
      indexAxis: 'y',
      plugins: {
        ...base?.plugins,
        tooltip: {
          ...base?.plugins?.tooltip,
          callbacks: { label: (item) => `${item.parsed.x} events` },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: { precision: 0, color: palette.muted },
          grid: { color: palette.grid },
          border: { display: false },
        },
        y: { grid: { display: false }, ticks: { color: palette.text } },
      },
    };
  });
}
