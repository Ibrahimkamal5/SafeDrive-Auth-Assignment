/**
 * Live monitoring (FR-19): what the API pushes on the SignalR hub (docs/API-CONTRACT.md, "Live monitoring").
 */

export type DrivingEventType =
  'Speeding' | 'HarshBraking' | 'HarshAcceleration' | 'SharpTurn' | 'PhoneUse';
export type Severity = 'Low' | 'Medium' | 'High';

/** One driving event, sent to the group `safety-managers` the moment it is saved. */
export interface LiveEvent {
  id: number;
  tripId: number;
  driverId: number;
  driverName: string;
  plateNumber: string;
  type: DrivingEventType;
  severity: Severity;
  speedKmh: number;
  latitude: number;
  longitude: number;
  occurredAt: string;
  isHighSeverity: boolean;
}

/** State of the hub connection, shown as the "Live / Reconnecting" badge. */
export type LiveConnectionState = 'offline' | 'connecting' | 'live' | 'reconnecting';

/** Display names of the event types. */
export const EVENT_TYPE_LABELS: Readonly<Record<DrivingEventType, string>> = {
  Speeding: 'Speeding',
  HarshBraking: 'Harsh braking',
  HarshAcceleration: 'Harsh acceleration',
  SharpTurn: 'Sharp turn',
  PhoneUse: 'Phone use',
};
