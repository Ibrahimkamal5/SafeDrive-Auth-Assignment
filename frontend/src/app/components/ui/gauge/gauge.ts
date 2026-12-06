import { Component, computed, input } from '@angular/core';
import { formatScore } from '../../../helpers/format';

let nextGaugeId = 0;

/** Length of the half circle drawn by the gauge (radius 100). */
const ARC_LENGTH = Math.PI * 100;

/**
 * A half-circle gauge for one score, as on the driver scorecard (#79). The arc runs from red (0) through amber to
 * green (max), so the colour under the needle end matches the risk level.
 *
 *   <app-gauge [value]="scorecard.score30Days" label="30-day score" />
 */
@Component({
  selector: 'app-gauge',
  templateUrl: './gauge.html',
  styleUrl: './gauge.css',
})
export class Gauge {
  readonly value = input<number | null | undefined>(null);
  readonly max = input(100);
  readonly label = input('Score');

  protected readonly gradientId = `gauge-gradient-${nextGaugeId++}`;
  protected readonly arcLength = ARC_LENGTH;

  protected readonly filled = computed(() => {
    const value = this.value();
    if (value === null || value === undefined || Number.isNaN(value)) {
      return 0;
    }
    return (Math.min(Math.max(value, 0), this.max()) / this.max()) * ARC_LENGTH;
  });

  protected readonly display = computed(() => formatScore(this.value()));

  protected readonly ariaLabel = computed(() => {
    const value = this.value();
    return value === null || value === undefined
      ? `${this.label()}: no data`
      : `${this.label()}: ${this.display()} out of ${this.max()}`;
  });
}
