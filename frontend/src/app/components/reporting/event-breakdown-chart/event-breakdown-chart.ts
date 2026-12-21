import { Component, computed, input } from '@angular/core';
import type { EventTypeCountDto } from '../../../models/dashboard.models';
import { EVENT_TYPE_LABELS } from '../../../models/live-event.models';

/** Horizontal bars keep every category and its exact count readable on narrow screens. */
@Component({
  selector: 'app-event-breakdown-chart',
  templateUrl: './event-breakdown-chart.html',
  styleUrl: './event-breakdown-chart.css',
})
export class EventBreakdownChart {
  readonly events = input.required<readonly EventTypeCountDto[]>();
  protected readonly total = computed(() =>
    this.events().reduce((sum, event) => sum + event.count, 0),
  );
  protected readonly bars = computed(() => {
    const events = this.events();
    const max = Math.max(1, ...events.map((event) => event.count));
    return events.map((event) => ({
      ...event,
      label: EVENT_TYPE_LABELS[event.type] ?? event.type,
      width: (event.count / max) * 100,
    }));
  });
}
