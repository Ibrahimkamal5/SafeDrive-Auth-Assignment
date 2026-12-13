import { PagedQuery } from './api.models';
import { RiskLevel } from './user.models';

/**
 * Driver shapes (docs/API-CONTRACT.md, FR-09). Enum values travel as their names.
 */

/** A driver's risk level as the API returns it: "No data" when the driver has no score yet (FR-17). */
export type DriverRiskLevel = RiskLevel | 'No data';

/** Value of the riskLevel filter: drivers without a score are asked for as "NoData". */
export type DriverRiskFilter = RiskLevel | 'NoData';

/** Columns GET /api/drivers can sort by. */
export type DriverSortBy = 'name' | 'score';

/** One driver in GET /api/drivers. */
export interface DriverDto {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  photoUrl: string | null;
  licenceNumber: string | null;
  joinedAt: string | null;
  /** 30-day score (FR-16); null when the driver has no completed trip in the window. */
  currentScore: number | null;
  riskLevel: DriverRiskLevel;
  isActive: boolean;
}

/** Query of GET /api/drivers: search covers name, e-mail and licence number. */
export interface DriverQuery extends PagedQuery {
  riskLevel?: DriverRiskFilter;
  sortBy?: DriverSortBy;
}

/** The risk-level filter values, in the order the page shows them. */
export const DRIVER_RISK_FILTERS: readonly DriverRiskFilter[] = ['High', 'Medium', 'Low', 'NoData'];
