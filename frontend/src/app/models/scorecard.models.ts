import type { DriverRiskLevel } from './driver.models';
import type { EventTypeCountDto, WeeklyScorePoint } from './dashboard.models';

/** GET /api/scorecard/me or /api/scorecard/{driverId} (FR-27). */
export interface DriverScorecardDto {
  driverId: number;
  fullName: string;
  currentScore: number | null;
  riskLevel: DriverRiskLevel;
  weekly: WeeklyScorePoint[];
  eventsByType: EventTypeCountDto[];
}
