import { Component, computed, input } from '@angular/core';
import { formatScore } from '../../../helpers/format';
import type { WeeklyScorePoint } from '../../../models/dashboard.models';

const WIDTH = 640;
const LEFT = 48;
const RIGHT = 24;
const TOP = 20;
const BOTTOM = 180;
const weekLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** A fixed 0–100 score axis; an absent week is a gap, not a zero. */
@Component({
  selector: 'app-weekly-score-chart',
  templateUrl: './weekly-score-chart.html',
  styleUrl: './weekly-score-chart.css',
})
export class WeeklyScoreChart {
  readonly points = input.required<readonly WeeklyScorePoint[]>();
  readonly seriesLabel = input('Weekly score');

  protected readonly ticks = [0, 25, 50, 75, 100];
  protected readonly formatScore = formatScore;
  protected readonly chartPoints = computed(() => {
    const points = this.points();
    const band = (WIDTH - LEFT - RIGHT) / Math.max(points.length, 1);
    return points.map((point, index) => ({
      ...point,
      label: weekLabel.format(new Date(`${point.weekStart}T00:00:00Z`)),
      x: LEFT + (index + 0.5) * band,
      y: point.score === null ? null : this.y(point.score),
    }));
  });
  protected readonly hasData = computed(() => this.points().some((p) => p.score !== null));
  protected readonly line = computed(() => {
    let connected = false;
    const segments: string[] = [];
    for (const point of this.chartPoints()) {
      if (point.y === null) {
        connected = false;
      } else {
        segments.push(`${connected ? 'L' : 'M'}${point.x} ${point.y}`);
        connected = true;
      }
    }
    return segments.join(' ');
  });

  protected y(score: number): number {
    return BOTTOM - (score / 100) * (BOTTOM - TOP);
  }
}
