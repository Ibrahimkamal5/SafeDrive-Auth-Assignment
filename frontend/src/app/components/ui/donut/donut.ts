import { Component, computed, input, signal } from '@angular/core';
import { Tone } from '../../../helpers/format';

/** One slice: `tone` picks its colour from the status colours (Low = success, High = danger...). */
export interface DonutSegment {
  label: string;
  value: number;
  tone: Tone;
}

const RADIUS = 60;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Surface gap between slices, in px along the ring. */
const GAP = 3;

/**
 * A ring chart with a headline number in the middle, such as drivers by risk level (#79). Hovering or focusing a
 * slice shows its label and count in the middle; keep a legend with the counts next to it on the page.
 *
 *   <app-donut [segments]="riskSegments()" centerValue="78.4" centerLabel="fleet average" />
 */
@Component({
  selector: 'app-donut',
  templateUrl: './donut.html',
  styleUrl: './donut.css',
})
export class Donut {
  readonly segments = input.required<readonly DonutSegment[]>();
  readonly centerValue = input<string | number | null>(null);
  readonly centerLabel = input<string>('');

  protected readonly radius = RADIUS;
  protected readonly active = signal<number | null>(null);

  protected readonly total = computed(() =>
    this.segments().reduce((sum, s) => sum + Math.max(s.value, 0), 0),
  );

  /** Each slice as a dash on the ring, starting at 12 o'clock. */
  protected readonly arcs = computed(() => {
    const total = this.total();
    const visible = this.segments().filter((s) => s.value > 0).length;
    let offset = 0;
    return this.segments().map((segment, index) => {
      const share = total > 0 ? Math.max(segment.value, 0) / total : 0;
      const length = share * CIRCUMFERENCE;
      const gap = visible > 1 && length > 0 ? GAP : 0;
      const arc = {
        index,
        segment,
        dash: `${Math.max(length - gap, 0)} ${CIRCUMFERENCE}`,
        offset: -offset,
        percent: Math.round(share * 100),
      };
      offset += length;
      return arc;
    });
  });

  protected readonly middle = computed(() => {
    const index = this.active();
    const arc = index === null ? null : this.arcs()[index];
    return arc
      ? { value: arc.segment.value, label: `${arc.segment.label} · ${arc.percent}%` }
      : { value: this.centerValue() ?? this.total(), label: this.centerLabel() };
  });

  protected readonly ariaLabel = computed(() =>
    this.segments()
      .map((s) => `${s.label}: ${s.value}`)
      .join(', '),
  );
}
