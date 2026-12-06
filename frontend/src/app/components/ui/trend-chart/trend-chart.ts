import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

/** One point on the x axis; a null value leaves a gap (no data that day). */
export interface TrendPoint {
  label: string;
  value: number | null;
}

let nextChartId = 0;

const PAD = { top: 14, right: 14, bottom: 28, left: 40 };
/** Width used before the chart is measured (and in unit tests). */
const FALLBACK_WIDTH = 600;

/** Rounded steps for the y axis: 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(range: number, count: number): number {
  const raw = range / Math.max(count, 1);
  const power = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10;
  return step * power;
}

/**
 * One series over time, as a line or as bars, with a hover tooltip (#79): fleet score per week, events per day.
 * It draws one measure on one axis; to compare measures, switch the series with app-filter-tabs above it.
 * A hidden table gives screen readers the same numbers.
 *
 *   <app-trend-chart [points]="weeklyScores()" type="line" [min]="0" [max]="100" [threshold]="60"
 *                    thresholdLabel="High-risk threshold" seriesLabel="Fleet score" />
 */
@Component({
  selector: 'app-trend-chart',
  templateUrl: './trend-chart.html',
  styleUrl: './trend-chart.css',
})
export class TrendChart {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly points = input.required<readonly TrendPoint[]>();
  readonly type = input<'line' | 'bar'>('line');
  /** Name of the series, for the tooltip and the hidden table. */
  readonly seriesLabel = input('Value');
  readonly unit = input('');
  readonly height = input(240);
  /** Fixed y range; when left out it is worked out from the data. */
  readonly min = input<number | undefined>(undefined);
  readonly max = input<number | undefined>(undefined);
  /** A dashed reference line, such as the high-risk score of 60. */
  readonly threshold = input<number | undefined>(undefined);
  readonly thresholdLabel = input('');

  protected readonly width = signal(FALLBACK_WIDTH);
  protected readonly hover = signal<number | null>(null);

  constructor() {
    afterNextRender(() => {
      const element = this.host.nativeElement;
      const measure = () => this.width.set(element.clientWidth || FALLBACK_WIDTH);
      measure();
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        this.destroyRef.onDestroy(() => observer.disconnect());
      }
    });
  }

  protected readonly pad = PAD;
  protected readonly areaId = `trend-area-${nextChartId++}`;

  protected readonly scale = computed(() => {
    const values = this.points()
      .map((p) => p.value)
      .filter((v): v is number => v !== null);
    const threshold = this.threshold();
    const extra = threshold === undefined ? [] : [threshold];
    const dataMin = Math.min(...values, ...extra, this.type() === 'bar' ? 0 : Infinity);
    const dataMax = Math.max(...values, ...extra);
    let min = this.min() ?? (Number.isFinite(dataMin) ? dataMin : 0);
    let max = this.max() ?? (Number.isFinite(dataMax) ? dataMax : 1);
    if (max === min) {
      max = min + 1;
    }
    const step = niceStep(max - min, 4);
    if (this.min() === undefined) {
      min = Math.floor(min / step) * step;
    }
    if (this.max() === undefined) {
      max = Math.ceil(max / step) * step;
    }
    const ticks: number[] = [];
    for (let t = min; t <= max + step / 1000; t += step) {
      ticks.push(Math.round(t * 1000) / 1000);
    }
    return { min, max, ticks };
  });

  protected readonly plot = computed(() => ({
    width: Math.max(this.width() - PAD.left - PAD.right, 10),
    height: Math.max(this.height() - PAD.top - PAD.bottom, 10),
  }));

  /** Horizontal centre of each point's band. */
  private x(index: number): number {
    const count = Math.max(this.points().length, 1);
    return PAD.left + ((index + 0.5) / count) * this.plot().width;
  }

  protected y(value: number): number {
    const { min, max } = this.scale();
    return PAD.top + (1 - (value - min) / (max - min)) * this.plot().height;
  }

  protected readonly coords = computed(() =>
    this.points().map((p, i) => ({
      ...p,
      index: i,
      x: this.x(i),
      y: p.value === null ? null : this.y(p.value),
    })),
  );

  /** The line, broken where a value is missing. */
  protected readonly linePath = computed(() => {
    let path = '';
    let open = false;
    for (const c of this.coords()) {
      if (c.y === null) {
        open = false;
        continue;
      }
      path += `${open ? 'L' : 'M'}${c.x.toFixed(1)} ${c.y.toFixed(1)} `;
      open = true;
    }
    return path.trim();
  });

  /** The shaded area under the line, one piece per unbroken run of values. */
  protected readonly areaPath = computed(() => {
    const bottom = PAD.top + this.plot().height;
    const runs: { x: number; y: number }[][] = [[]];
    for (const c of this.coords()) {
      if (c.y === null) {
        runs.push([]);
      } else {
        runs.at(-1)!.push({ x: c.x, y: c.y });
      }
    }
    return runs
      .filter((run) => run.length > 1)
      .map(
        (run) =>
          `M${run[0]!.x} ${bottom} ${run.map((c) => `L${c.x} ${c.y}`).join(' ')} L${run.at(-1)!.x} ${bottom} Z`,
      )
      .join(' ');
  });

  /** Bars with 4px rounded tops, anchored to the baseline. */
  protected readonly bars = computed(() => {
    const count = Math.max(this.points().length, 1);
    const band = this.plot().width / count;
    const barWidth = Math.max(Math.min(band * 0.62, 28), 2);
    const base = this.y(Math.max(this.scale().min, 0));
    return this.coords()
      .filter((c) => c.y !== null)
      .map((c) => {
        const top = Math.min(c.y!, base);
        const height = Math.abs(base - c.y!);
        const r = Math.min(4, barWidth / 2, height);
        const left = c.x - barWidth / 2;
        const right = c.x + barWidth / 2;
        const d = `M${left} ${base} V${top + r} Q${left} ${top} ${left + r} ${top} H${right - r} Q${right} ${top} ${right} ${top + r} V${base} Z`;
        return { index: c.index, d };
      });
  });

  /** About six x labels, evenly spaced, always including the last one. */
  protected readonly xLabels = computed(() => {
    const coords = this.coords();
    const every = Math.max(1, Math.ceil(coords.length / 6));
    return coords.filter((c, i) => i % every === 0 || i === coords.length - 1);
  });

  protected readonly tooltip = computed(() => {
    const index = this.hover();
    const c = index === null ? null : this.coords()[index];
    if (!c) {
      return null;
    }
    const left = Math.min(Math.max(c.x, 70), this.width() - 70);
    return { ...c, left, top: c.y ?? PAD.top + this.plot().height / 2 };
  });

  protected format(value: number | null): string {
    if (value === null) {
      return 'No data';
    }
    const text = Number.isInteger(value) ? value.toString() : value.toFixed(1);
    return this.unit() ? `${text} ${this.unit()}` : text;
  }

  protected onMove(event: MouseEvent): void {
    const rect = (event.currentTarget as Element).getBoundingClientRect();
    const scaleX = rect.width ? this.width() / rect.width : 1;
    const x = (event.clientX - rect.left) * scaleX - PAD.left;
    const count = this.points().length;
    if (!count) {
      return;
    }
    const index = Math.floor((x / this.plot().width) * count);
    this.hover.set(Math.min(Math.max(index, 0), count - 1));
  }
}
