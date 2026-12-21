import { IconName } from '../components/ui/icon/icons';
import { Role } from '../models/user.models';

/**
 * Who may open each area of the app (permissions matrix, brief section 2; docs/API-CONTRACT.md).
 * The route guards in app.routes.ts use these lists; ROLE_NAV below is tested against them, so a page is never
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

/** A sidebar link. */
export interface NavLink {
  label: string;
  path: string;
  icon: IconName;
}

/** A titled group of sidebar links. */
export interface NavSection {
  label: string;
  links: readonly NavLink[];
}

const link = (label: string, path: string, icon: IconName): NavLink => ({ label, path, icon });

/**
 * The sidebar of each role, as in the approved template. Every path is a route that the role may open: a unit test
 * checks each link against the route's `data.roles`, so a role never sees a link the guard would refuse.
 */
export const ROLE_NAV: Readonly<Record<Role, readonly NavSection[]>> = {
  Admin: [
    {
      label: 'Overview',
      links: [
        link('Dashboard', '/dashboard', 'dashboard'),
        link('Live monitoring', '/monitoring', 'live'),
      ],
    },
    {
      label: 'Administration',
      links: [
        link('Users', '/users', 'users'),
        link('Vehicles', '/vehicles', 'vehicles'),
        link('Score rules', '/score-rules', 'rules'),
        link('Background jobs', '/jobs', 'jobs'),
        link('Audit log', '/audit-log', 'history'),
      ],
    },
    {
      label: 'Safety',
      links: [
        link('Trips', '/trips', 'trips'),
        link('Events & disputes', '/events', 'events'),
        link('Coaching sessions', '/coaching', 'coaching'),
        link('Scorecards & reports', '/drivers', 'scorecard'),
        link('Leaderboard', '/leaderboard', 'trophy'),
      ],
    },
  ],
  SafetyManager: [
    {
      label: 'Overview',
      links: [
        link('Dashboard', '/dashboard', 'dashboard'),
        link('Live monitoring', '/monitoring', 'live'),
      ],
    },
    {
      label: 'Operations',
      links: [
        link('Trips', '/trips', 'trips'),
        link('Events & disputes', '/events', 'events'),
        link('Coaching sessions', '/coaching', 'coaching'),
        link('Drivers', '/drivers', 'drivers'),
        link('Leaderboard', '/leaderboard', 'trophy'),
      ],
    },
    { label: 'Admin', links: [link('Score rules', '/score-rules', 'rules')] },
  ],
  Driver: [
    {
      label: 'My driving',
      links: [
        link('My scorecard', '/scorecard', 'scorecard'),
        link('Current trip', '/my-trip', 'steering'),
        link('My trips', '/trips', 'trips'),
        link('My events', '/events', 'events'),
        link('Coaching', '/coaching', 'coaching'),
        link('Leaderboard', '/leaderboard', 'trophy'),
      ],
    },
    {
      label: 'Account',
      links: [link('Profile', '/profile', 'user'), link('Notifications', '/notifications', 'bell')],
    },
  ],
};

/** The sidebar sections of a role; none when nobody is signed in. */
export function navSectionsFor(role: Role | null | undefined): readonly NavSection[] {
  return role ? ROLE_NAV[role] : [];
}

/** Every sidebar link of a role, in display order. */
export function navLinksFor(role: Role | null | undefined): NavLink[] {
  return navSectionsFor(role).flatMap((section) => section.links);
}
