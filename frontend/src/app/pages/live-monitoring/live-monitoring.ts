import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { LiveMap } from '../../components/live-map/live-map';
import { EVENT_TYPE_LABELS, LiveConnectionState, LiveEvent } from '../../models/live-event.models';
import { LiveMonitoring as LiveMonitoringService } from '../../services/live-monitoring';

/** Badge text and Bootstrap color for each connection state. */
export const STATE_BADGES: Readonly<Record<LiveConnectionState, { label: string; css: string }>> = {
  live: { label: 'Live', css: 'text-bg-success' },
  connecting: { label: 'Connecting…', css: 'text-bg-secondary' },
  reconnecting: { label: 'Reconnecting…', css: 'text-bg-warning' },
  offline: { label: 'Offline', css: 'text-bg-dark' },
};

/**
 * Live monitoring screen for Admins and Safety Managers (FR-19). New driving events appear at the top of the list
 * and on the map the moment the API saves them (SignalR); high-severity events are highlighted. The badge shows
 * whether the connection is live or reconnecting.
 */
@Component({
  selector: 'app-live-monitoring',
  imports: [DatePipe, LiveMap, PageHeader],
  templateUrl: './live-monitoring.html',
  styleUrl: './live-monitoring.css',
})
export class LiveMonitoring {
  protected readonly live = inject(LiveMonitoringService);
  protected readonly typeLabels = EVENT_TYPE_LABELS;

  protected readonly highOnly = signal(false);
  protected readonly follow = signal(true);
  protected readonly selectedId = signal<number | null>(null);

  protected readonly badge = computed(() => STATE_BADGES[this.live.state()]);
  protected readonly visibleEvents = computed(() =>
    this.highOnly() ? this.live.events().filter((e) => e.isHighSeverity) : this.live.events(),
  );
  protected readonly driverCount = computed(
    () => new Set(this.live.events().map((e) => e.driverId)).size,
  );
  protected readonly lastEvent = computed<LiveEvent | undefined>(() => this.live.events()[0]);

  protected select(id: number): void {
    this.selectedId.set(this.selectedId() === id ? null : id);
  }

  protected toggleHighOnly(event: Event): void {
    this.highOnly.set((event.target as HTMLInputElement).checked);
  }

  protected toggleFollow(event: Event): void {
    this.follow.set((event.target as HTMLInputElement).checked);
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.live.clear();
  }
}
