import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { PagedResult } from '../models/api.models';
import { EndTripRequest, TripDetailsDto, TripDto, TripQuery } from '../models/trip.models';

/**
 * Trips (FR-10 to FR-14). A driver starts, follows and ends their own trip; everyone reads the trip list and the
 * trip details (a driver only their own trips, filtered by the API).
 */
@Injectable({ providedIn: 'root' })
export class TripsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/trips`;

  /** GET /api/trips (FR-13). Empty values are left out, so the API applies its defaults. */
  list(query: TripQuery = {}): Observable<PagedResult<TripDto>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      const text = typeof value === 'string' ? value.trim() : value;
      if (text !== undefined && text !== null && text !== '') {
        params = params.set(key, String(text));
      }
    }
    return this.http.get<PagedResult<TripDto>>(this.baseUrl, { params });
  }

  /** GET /api/trips/{id} (FR-14): the trip with its events. 404 for another driver's trip. */
  get(id: number): Observable<TripDetailsDto> {
    return this.http.get<TripDetailsDto>(`${this.baseUrl}/${id}`);
  }

  /** GET /api/trips/current (Driver): the trip in progress, or null when there is none (204). */
  current(): Observable<TripDto | null> {
    return this.http
      .get<TripDto | null>(`${this.baseUrl}/current`)
      .pipe(map((trip) => trip ?? null));
  }

  /** POST /api/trips (FR-10, Driver): starts a trip in the vehicle. 409 when a trip is already in progress. */
  start(vehicleId: number): Observable<TripDto> {
    return this.http.post<TripDto>(this.baseUrl, { vehicleId });
  }

  /** POST /api/trips/{id}/end (FR-12, Driver): ends the trip; the answer carries the trip score (FR-15). */
  end(id: number, request: EndTripRequest): Observable<TripDto> {
    return this.http.post<TripDto>(`${this.baseUrl}/${id}/end`, request);
  }
}
