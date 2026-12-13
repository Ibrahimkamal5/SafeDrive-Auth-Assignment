import { PagedQuery } from './api.models';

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

/** Every role, in the order the pages list them. */
export const ROLES: readonly Role[] = ['Admin', 'SafetyManager', 'Driver'];

/** Columns GET /api/users can sort by. */
export type UserSortBy = 'name' | 'email' | 'role' | 'createdAt';

/** Status filter of the users page: maps to the isActive and isLocked query parameters. */
export type UserStatusFilter = 'active' | 'inactive' | 'locked';

export const USER_STATUS_FILTERS: readonly UserStatusFilter[] = ['active', 'inactive', 'locked'];

/** Query string of GET /api/users (FR-06). */
export interface UserQuery extends PagedQuery {
  role?: Role;
  isActive?: boolean;
  isLocked?: boolean;
  sortBy?: UserSortBy;
}

/** Body of POST /api/users (FR-01). Licence number and join date are for drivers only. */
export interface CreateUserRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  role: Role;
  temporaryPassword: string;
  licenceNumber?: string;
  /** yyyy-MM-dd; the API uses today when it is left out. */
  joinedAt?: string;
}

/** Body of PUT /api/profile (FR-05). E-mail, role, licence and join date are managed by the Admin. */
export interface UpdateProfileRequest {
  fullName: string;
  phoneNumber: string;
}
