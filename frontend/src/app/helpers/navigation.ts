import { Role } from '../models/user.models';

/**
 * Who may open each area of the app (permissions matrix, brief section 2; docs/API-CONTRACT.md).
 * The same lists drive the route guards in app.routes.ts and the links in the header, so a page is never
 * linked for a role that the guard would refuse. The API enforces the same roles on every endpoint.
 */
export const ACCESS = {
  everyone: ['Admin', 'SafetyManager', 'Driver'],
  staff: ['Admin', 'SafetyManager'],
  admin: ['Admin'],
  driver: ['Driver'],
} as const satisfies Record<string, readonly Role[]>;

/** The page each role opens after login. */
export const ROLE_HOME: Readonly<Record<Role, string>> = {
  Admin: '/dashboard',
  SafetyManager: '/dashboard',
  Driver: '/scorecard',
};

/** Home page for a role; the public start page when nobody is signed in. */
export function homeUrlFor(role: Role | null | undefined): string {
  return role ? ROLE_HOME[role] : '/';
}

/** True when the role is one of the allowed roles. No list means any signed-in user. */
export function hasRole(role: Role | null | undefined, allowed?: readonly Role[]): boolean {
  if (!role) {
    return false;
  }
  return !allowed || allowed.includes(role);
}

/** A header link. Links with group 'manage' are shown in the Manage menu. */
export interface NavLink {
  label: string;
  path: string;
  roles: readonly Role[];
  group?: 'manage';
}

export const NAV_LINKS: readonly NavLink[] = [
  { label: 'Dashboard', path: '/dashboard', roles: ACCESS.staff },
  { label: 'My scorecard', path: '/scorecard', roles: ACCESS.driver },
  { label: 'My trip', path: '/my-trip', roles: ACCESS.driver },
  { label: 'Monitoring', path: '/monitoring', roles: ACCESS.staff },
  { label: 'Drivers', path: '/drivers', roles: ACCESS.staff },
  { label: 'Trips', path: '/trips', roles: ACCESS.everyone },
  { label: 'Events', path: '/events', roles: ACCESS.everyone },
  { label: 'Coaching', path: '/coaching', roles: ACCESS.everyone },
  { label: 'Users', path: '/users', roles: ACCESS.admin, group: 'manage' },
  { label: 'Vehicles', path: '/vehicles', roles: ACCESS.admin, group: 'manage' },
  { label: 'Score rules', path: '/score-rules', roles: ACCESS.staff, group: 'manage' },
  { label: 'Background jobs', path: '/jobs', roles: ACCESS.admin, group: 'manage' },
];

/** The header links a role may see, in display order. */
export function navLinksFor(role: Role | null | undefined): NavLink[] {
  return role ? NAV_LINKS.filter((link) => link.roles.includes(role)) : [];
}
