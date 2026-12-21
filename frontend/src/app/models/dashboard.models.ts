import type { DrivingEventType } from './live-event.models';

/** GET /api/dashboard/kpis (FR-25). A null fleet score means no score data. */
export interface DashboardKpiDto {
  activeDrivers: number;
  fleetAverageScore: number | null;
  highRiskDrivers: number;
  eventsThisWeek: number;
}

/** GET /api/dashboard/fleet-score-weekly (FR-26), oldest week first, Sunday UTC. */
export interface FleetScoreWeekDto {
  weekStart: string;
  averageScore: number | null;
}

/** Shared by the fleet dashboard and individual scorecards. */
export interface EventTypeCountDto {
  type: DrivingEventType;
  count: number;
}

export interface WeeklyScorePoint {
  weekStart: string;
  score: number | null;
}
