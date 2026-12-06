import {
  Component,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { EVENT_TYPE_LABELS, LiveEvent, Severity } from '../../models/live-event.models';

/** Start view before the first event arrives (Amman). */
export const DEFAULT_CENTER: L.LatLngTuple = [31.9539, 35.9106];
export const DEFAULT_ZOOM = 12;

export const SEVERITY_COLORS: Readonly<Record<Severity, string>> = {
  Low: '#16a34a',
  Medium: '#f59e0b',
  High: '#dc2626',
};

/**
 * The map of the live monitoring page (FR-19): one marker per event on OpenStreetMap tiles (Leaflet).
 * High-severity events have a larger red marker. Clicking a marker selects the event; selecting an event in the
 * list opens its marker. With `follow` on, the map moves to each new event.
 */
@Component({
  selector: 'app-live-map',
  templateUrl: './live-map.html',
  styleUrl: './live-map.css',
})
export class LiveMap {
  readonly events = input.required<readonly LiveEvent[]>();
  readonly selectedId = input<number | null>(null);
  readonly follow = input(true);
  readonly selected = output<number>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('map');
  private readonly element = inject(ElementRef<HTMLElement>);

  private map: L.Map | null = null;
  private readonly markers = new Map<number, L.CircleMarker>();
  private newestId: number | null = null;

  constructor() {
    afterNextRender(() => {
      this.map = L.map(this.host().nativeElement, { zoomControl: true }).setView(
        DEFAULT_CENTER,
        DEFAULT_ZOOM,
      );
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(this.map);
      this.sync(untracked(this.events));
      this.focus(untracked(this.selectedId));
    });

    effect(() => this.sync(this.events()));
    effect(() => this.focus(this.selectedId()));
  }

  /** Adds markers for new events, removes markers of events that left the list, follows the newest event. */
  private sync(events: readonly LiveEvent[]): void {
    const map = this.map;
    if (!map) {
      return;
    }

    const ids = new Set(events.map((e) => e.id));
    for (const [id, marker] of this.markers) {
      if (!ids.has(id)) {
        marker.remove();
        this.markers.delete(id);
      }
    }

    // Oldest first, so the newest marker is drawn on top.
    for (const event of [...events].reverse()) {
      if (!this.markers.has(event.id)) {
        this.markers.set(event.id, this.createMarker(event).addTo(map));
      }
    }

    const newest = events[0];
    if (newest && newest.id !== this.newestId) {
      this.newestId = newest.id;
      if (untracked(this.follow) && untracked(this.selectedId) === null) {
        map.panTo([newest.latitude, newest.longitude], { animate: true });
      }
    } else if (!newest) {
      this.newestId = null;
    }
  }

  private focus(id: number | null): void {
    const marker = id === null ? undefined : this.markers.get(id);
    if (!this.map || !marker) {
      return;
    }
    this.map.flyTo(marker.getLatLng(), Math.max(this.map.getZoom(), 14), { duration: 0.6 });
    marker.openPopup();
  }

  private createMarker(event: LiveEvent): L.CircleMarker {
    const color = SEVERITY_COLORS[event.severity];
    const marker = L.circleMarker([event.latitude, event.longitude], {
      radius: event.isHighSeverity ? 11 : 7,
      color: '#ffffff',
      weight: 2,
      fillColor: color,
      fillOpacity: 0.9,
      className: event.isHighSeverity ? 'live-marker live-marker-high' : 'live-marker',
    });
    marker.bindPopup(this.popupFor(event));
    marker.on('click', () => this.selected.emit(event.id));
    return marker;
  }

  private popupFor(event: LiveEvent): HTMLElement {
    // Built with DOM nodes (not an HTML string) so names from the API are never parsed as markup.
    const box = this.element.nativeElement.ownerDocument.createElement('div');
    const title = box.appendChild(box.ownerDocument.createElement('strong'));
    title.textContent = `${EVENT_TYPE_LABELS[event.type]} · ${event.severity}`;
    const details = box.appendChild(box.ownerDocument.createElement('div'));
    details.textContent = `${event.driverName} · ${event.plateNumber} · ${event.speedKmh} km/h`;
    const time = box.appendChild(box.ownerDocument.createElement('div'));
    time.className = 'text-body-secondary small';
    time.textContent = new Date(event.occurredAt).toLocaleTimeString();
    return box;
  }
}
