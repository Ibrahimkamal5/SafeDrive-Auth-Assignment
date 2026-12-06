/**
 * Shapes of the API data behind the app shell (#81, #82), matching docs/API-CONTRACT.md.
 */

/** One notification (FR-24), as listed by GET /api/notifications and pushed live as `notificationCreated`. */
export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

/** GET /api/dashboard/activity (Admin, Safety Manager). */
export interface DashboardActivity {
  tripsInProgress: number;
  openDisputes: number;
}

/** One recurring background job from GET /api/admin/jobs (Admin, Safety Manager). */
export interface RecurringJobStatus {
  id: string;
  name: string;
  cron: string;
  timeZone: string;
  lastRunAt: string | null;
  /** Succeeded, Failed, Processing, Enqueued... null until the first run. */
  lastResult: string | null;
  nextRunAt: string | null;
}

/** A trip as returned by GET /api/trips/current (Driver). */
export interface TripSummary {
  id: number;
  driverId: number;
  driverName: string;
  vehicleId: number;
  plateNumber: string;
  startedAt: string;
  endedAt: string | null;
  distanceKm: number | null;
  score: number | null;
  status: 'InProgress' | 'Completed';
  eventCount: number;
}

/** GET /api/search: at most five matches per group. A driver gets only their own trips. */
export interface SearchResult {
  drivers: SearchDriverHit[];
  trips: SearchTripHit[];
  vehicles: SearchVehicleHit[];
}

export interface SearchDriverHit {
  id: number;
  fullName: string;
  email: string;
  licenceNumber: string | null;
  riskLevel: 'Low' | 'Medium' | 'High' | null;
}

export interface SearchTripHit {
  id: number;
  driverName: string;
  plateNumber: string;
  startedAt: string;
  status: 'InProgress' | 'Completed';
  score: number | null;
}

export interface SearchVehicleHit {
  id: number;
  plateNumber: string;
  model: string;
  type: 'Van' | 'Truck' | 'Car';
}
