/**
 * Account shapes (docs/API-CONTRACT.md, section 2). Enum values travel as their names.
 */

export type Role = 'Admin' | 'SafetyManager' | 'Driver';

export type RiskLevel = 'Low' | 'Medium' | 'High';

/** The signed-in user returned by login and GET /api/auth/me. */
export interface UserSummary {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  photoUrl: string | null;
  mustChangePassword: boolean;
}

/** Full account details (GET /api/profile, /api/users). Driver-only fields are null for other roles. */
export interface UserDto {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: Role;
  photoUrl: string | null;
  licenceNumber: string | null;
  joinedAt: string | null;
  currentScore: number | null;
  riskLevel: RiskLevel | null;
  isActive: boolean;
  mustChangePassword: boolean;
  /** True after three failed logins until an Admin unlocks the account (FR-02). */
  isLocked: boolean;
  /** When the account was locked; null unless isLocked is true. */
  lockedAt: string | null;
  createdAt: string;
}

/** Display names for the roles. */
export const ROLE_LABELS: Record<Role, string> = {
  Admin: 'Admin',
  SafetyManager: 'Safety Manager',
  Driver: 'Driver',
};
