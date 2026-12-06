import { Component, computed, input } from '@angular/core';

/**
 * A small trend line without axes, for example a driver's score over the last weeks (#79).
 * The accessible name says where the series starts and ends.
 *
 *   <app-sparkline [values]="history().map(p => p.score)" label="Score trend" />
 */
@Component({
  selector: 'app-sparkline',
  templateUrl: './sparkline.html',
  styleUrl: './sparkline.css',
})
export class Sparkline {
  readonly values = input.required<readonly number[]>();
  readonly label = input('Trend');
  readonly width = input(240);
  readonly height = input(48);

  protected readonly points = computed(() => {
    const values = this.values();
    if (values.length === 0) {
      return [];
    }
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const pad = 6;
    const w = this.width() - pad * 2;
    const h = this.height() - pad * 2;
    return values.map((v, i) => ({
      x: pad + (values.length === 1 ? w : (i / (values.length - 1)) * w),
      y: pad + (1 - (v - min) / range) * h,
    }));
  });

  protected readonly path = computed(() =>
    this.points()
      .map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' '),
  );

  protected readonly last = computed(() => this.points().at(-1) ?? null);

  protected readonly ariaLabel = computed(() => {
    const values = this.values();
    return values.length
      ? `${this.label()}: from ${values[0]} to ${values.at(-1)}`
      : `${this.label()}: no data`;
  });
}
