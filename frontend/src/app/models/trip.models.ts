import type { PagedQuery } from './api.models';
import type { DrivingEventDto } from './driving-event.models';

/**
 * Trip shapes (docs/API-CONTRACT.md, "Start a trip", "End a trip", "Trip list and trip details"; FR-10 to FR-15).
 * Dates are UTC ISO strings; the status travels as its name.
 */

export type TripStatus = 'InProgress' | 'Completed';

/** Columns GET /api/trips can sort by. */
export type TripSortBy = 'startedAt' | 'score' | 'distanceKm';

/** One trip, as returned by every trip endpoint. Distance and score are null until the trip ends. */
export interface TripDto {
  id: number;
  driverId: number;
  driverName: string;
  vehicleId: number;
  plateNumber: string;
  startedAt: string;
  endedAt: string | null;
  distanceKm: number | null;
  score: number | null;
  status: TripStatus;
  eventCount: number;
}

/** GET /api/trips/{id} (FR-14): the trip and all its events, oldest first (dismissed events included). */
export interface TripDetailsDto extends TripDto {
  events: DrivingEventDto[];
}

/**
 * Query of GET /api/trips (FR-13). Every filter is optional. from / to are whole UTC days (yyyy-MM-dd) on the
 * start time; minScore / maxScore are 0 - 100 and only find Completed trips.
 */
export interface TripQuery extends Omit<PagedQuery, 'search' | 'sortBy'> {
  driverId?: number;
  vehicleId?: number;
  from?: string;
  to?: string;
  minScore?: number;
  maxScore?: number;
  status?: TripStatus;
  sortBy?: TripSortBy;
}

/** Body of POST /api/trips/{id}/end (FR-12). */
export interface EndTripRequest {
  distanceKm: number;
}

/** Longest distance the API accepts when a trip ends (EndTripRequest.MaxDistanceKm). */
export const MAX_TRIP_DISTANCE_KM = 10000;

/** Display names of the trip statuses. */
export const TRIP_STATUS_LABELS: Readonly<Record<TripStatus, string>> = {
  InProgress: 'In progress',
  Completed: 'Completed',
};
