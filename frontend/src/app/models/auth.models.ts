import { UserSummary } from './user.models';

/**
 * Authentication shapes (docs/API-CONTRACT.md, "Authentication").
 */

/** Body of POST /api/auth/login. */
export interface LoginRequest {
  email: string;
  password: string;
}

/** Body of POST /api/auth/change-password. */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** Returned by login and change-password: the JWT, its UTC expiry and the signed-in user. */
export interface LoginResponse {
  token: string;
  expiresAt: string;
  user: UserSummary;
}

/** Why the user was sent back to the login page. */
export type LogoutReason = 'expired' | 'signed-out';
