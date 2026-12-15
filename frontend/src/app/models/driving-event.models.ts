import type { PagedQuery } from './api.models';
import type {
  DrivingEventType,
  Severity,
} from './live-event.models';

export type ReviewStatus =
  | 'New'
  | 'Reviewed'
  | 'Disputed'
  | 'Accepted'
  | 'Dismissed';

export type EventSortBy = 'occurredAt' | 'severity';

export interface DrivingEventDto {
  id: number;
  tripId: number;
  driverId: number;
  type: DrivingEventType;
  severity: Severity;
  speedKmh: number;
  latitude: number;
  longitude: number;
  occurredAt: string;
  reviewStatus: ReviewStatus;
  disputeReason: string | null;
  disputedAt: string | null;
  reviewNote: string | null;
  reviewedById: number | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
}

export interface DrivingEventQuery extends PagedQuery {
  driverId?: number;
  tripId?: number;
  type?: DrivingEventType;
  severity?: Severity;
  reviewStatus?: ReviewStatus;
  from?: string;
  to?: string;
  sortBy?: EventSortBy;
  sortDirection?: 'asc' | 'desc';
}

export interface SubmitDisputeRequest {
  reason: string;
}

export interface ReviewDisputeRequest {
  note: string;
}