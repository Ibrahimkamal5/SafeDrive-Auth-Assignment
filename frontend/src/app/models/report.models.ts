export type ReportFormat = 'xlsx' | 'pdf';
export type ReportScope = 'own' | 'driver' | 'fleet';

/** Both dates are inclusive UTC calendar dates. Staff omit driverId for all active drivers. */
export interface ScorecardReportQuery {
  from: string;
  to: string;
  format: ReportFormat;
  driverId?: number;
}
