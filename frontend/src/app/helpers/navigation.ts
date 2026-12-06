import { IconName } from '../components/ui/icon/icons';
import { Role } from '../models/user.models';

/**
 * Who may open each area of the app (permissions matrix, brief section 2; docs/API-CONTRACT.md).
 * The same lists drive the route guards in app.routes.ts and the links in the sidebar, so a page is never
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

/** The sidebar sections, in display order. */
export const NAV_SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'operations', label: 'Operations' },
  { id: 'admin', label: 'Admin' },
] as const;

export type NavSection = (typeof NAV_SECTIONS)[number]['id'];

/** A sidebar link, with the section it is listed under and its icon. */
export interface NavLink {
  label: string;
  path: string;
  roles: readonly Role[];
  section: NavSection;
  icon: IconName;
}

export const NAV_LINKS: readonly NavLink[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    roles: ACCESS.staff,
    section: 'overview',
    icon: 'dashboard',
  },
  {
    label: 'My scorecard',
    path: '/scorecard',
    roles: ACCESS.driver,
    section: 'overview',
    icon: 'scorecard',
  },
  {
    label: 'My trip',
    path: '/my-trip',
    roles: ACCESS.driver,
    section: 'overview',
    icon: 'steering',
  },
  {
    label: 'Live monitoring',
    path: '/monitoring',
    roles: ACCESS.staff,
    section: 'overview',
    icon: 'live',
  },
  {
    label: 'Drivers',
    path: '/drivers',
    roles: ACCESS.staff,
    section: 'operations',
    icon: 'drivers',
  },
  { label: 'Trips', path: '/trips', roles: ACCESS.everyone, section: 'operations', icon: 'trips' },
  {
    label: 'Events',
    path: '/events',
    roles: ACCESS.everyone,
    section: 'operations',
    icon: 'events',
  },
  {
    label: 'Coaching',
    path: '/coaching',
    roles: ACCESS.everyone,
    section: 'operations',
    icon: 'coaching',
  },
  { label: 'Users', path: '/users', roles: ACCESS.admin, section: 'admin', icon: 'users' },
  { label: 'Vehicles', path: '/vehicles', roles: ACCESS.admin, section: 'admin', icon: 'vehicles' },
  {
    label: 'Score rules',
    path: '/score-rules',
    roles: ACCESS.staff,
    section: 'admin',
    icon: 'rules',
  },
  { label: 'Background jobs', path: '/jobs', roles: ACCESS.admin, section: 'admin', icon: 'jobs' },
];

/** The links a role may see, in display order. */
export function navLinksFor(role: Role | null | undefined): NavLink[] {
  return role ? NAV_LINKS.filter((link) => link.roles.includes(role)) : [];
}

/** The links a role may see, grouped by section; sections with no link are left out. */
export function navSectionsFor(
  role: Role | null | undefined,
): { id: NavSection; label: string; links: NavLink[] }[] {
  const links = navLinksFor(role);
  return NAV_SECTIONS.map((section) => ({
    ...section,
    links: links.filter((link) => link.section === section.id),
  })).filter((section) => section.links.length > 0);
}
