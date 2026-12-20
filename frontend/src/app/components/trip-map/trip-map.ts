import { formatDate } from '@angular/common';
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
import { DrivingEventDto } from '../../models/driving-event.models';
import { EVENT_TYPE_LABELS } from '../../models/live-event.models';
import { DEFAULT_CENTER, DEFAULT_ZOOM, SEVERITY_COLORS } from '../live-map/live-map';

/** Colour of the route line between the events (the brand blue, readable on the light and dark tiles). */
export const ROUTE_COLOR = '#2563eb';

/**
 * The map of one trip (FR-14): its events in time order on OpenStreetMap tiles (Leaflet), joined by a line so the
 * route can be followed, and zoomed to show all of them. Markers use the live map's severity colours; a dismissed
 * event is drawn faded, because it no longer counts in the score. Clicking a marker selects the event; selecting
 * an event in the list opens its marker.
 */
@Component({
  selector: 'app-trip-map',
  templateUrl: './trip-map.html',
  styleUrl: './trip-map.css',
})
export class TripMap {
  /** The trip's events, oldest first (as GET /api/trips/{id} returns them). */
  readonly events = input.required<readonly DrivingEventDto[]>();
  readonly selectedId = input<number | null>(null);
  readonly selected = output<number>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('map');
  private readonly element = inject(ElementRef<HTMLElement>);

  private map: L.Map | null = null;
  private layer: L.LayerGroup | null = null;
  private readonly markers = new Map<number, L.CircleMarker>();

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
      this.layer = L.layerGroup().addTo(this.map);
      this.draw(untracked(this.events));
      this.focus(untracked(this.selectedId));
    });

    effect(() => this.draw(this.events()));
    effect(() => this.focus(this.selectedId()));
  }

  /** Draws the route and the markers again, then zooms to fit them. */
  private draw(events: readonly DrivingEventDto[]): void {
    const map = this.map;
    const layer = this.layer;
    if (!map || !layer) {
      return;
    }

    layer.clearLayers();
    this.markers.clear();
    if (events.length === 0) {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
      return;
    }

    const points = events.map((e) => L.latLng(e.latitude, e.longitude));
    if (points.length > 1) {
      L.polyline(points, {
        color: ROUTE_COLOR,
        weight: 3,
        opacity: 0.7,
        dashArray: '6 6',
        className: 'trip-route',
      }).addTo(layer);
    }

    for (const event of events) {
      this.markers.set(event.id, this.createMarker(event).addTo(layer));
    }

    map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 15 });
  }

  private focus(id: number | null): void {
    const marker = id === null ? undefined : this.markers.get(id);
    if (!this.map || !marker) {
      return;
    }
    this.map.flyTo(marker.getLatLng(), Math.max(this.map.getZoom(), 15), { duration: 0.6 });
    marker.openPopup();
  }

  private createMarker(event: DrivingEventDto): L.CircleMarker {
    const dismissed = event.reviewStatus === 'Dismissed';
    const marker = L.circleMarker([event.latitude, event.longitude], {
      radius: event.severity === 'High' ? 10 : 7,
      color: '#ffffff',
      weight: 2,
      fillColor: SEVERITY_COLORS[event.severity],
      fillOpacity: dismissed ? 0.35 : 0.9,
      className: dismissed ? 'trip-marker trip-marker-dismissed' : 'trip-marker',
    });
    marker.bindPopup(this.popupFor(event));
    marker.on('click', () => this.selected.emit(event.id));
    return marker;
  }

  private popupFor(event: DrivingEventDto): HTMLElement {
    // Built with DOM nodes (not an HTML string) so text from the API is never parsed as markup.
    const doc = this.element.nativeElement.ownerDocument;
    const box = doc.createElement('div');
    const title = box.appendChild(doc.createElement('strong'));
    title.textContent = `${EVENT_TYPE_LABELS[event.type]} · ${event.severity}`;
    const details = box.appendChild(doc.createElement('div'));
    details.textContent = `${event.speedKmh} km/h · ${formatDate(event.occurredAt, 'HH:mm:ss', 'en-US')}`;
    if (event.reviewStatus === 'Dismissed') {
      const note = box.appendChild(doc.createElement('div'));
      note.className = 'text-body-secondary small';
      note.textContent = 'Removed: does not count in the score';
    }
    return box;
  }
}
