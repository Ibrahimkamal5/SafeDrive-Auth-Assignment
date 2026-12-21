import { Route } from '@angular/router';
import { routes } from '../app.routes';
import { Role } from '../models/user.models';
import { ACCESS, hasRole, homeUrlFor, navLinksFor, navSectionsFor } from './navigation';

/** Every route inside the protected group, by path. */
function protectedRoutes(): Map<string, Route> {
  const group = routes.find((r) => r.path === '' && r.children);
  return new Map((group?.children ?? []).map((r) => [r.path ?? '', r]));
}

describe('navigation', () => {
  it('opens the home page of each role after login', () => {
    expect(homeUrlFor('Admin')).toBe('/dashboard');
    expect(homeUrlFor('SafetyManager')).toBe('/dashboard');
    expect(homeUrlFor('Driver')).toBe('/scorecard');
    expect(homeUrlFor(null)).toBe('/');
  });

  it('checks roles', () => {
    expect(hasRole('Driver', ACCESS.staff)).toBe(false);
    expect(hasRole('SafetyManager', ACCESS.staff)).toBe(true);
    expect(hasRole('Driver')).toBe(true);
    expect(hasRole(null)).toBe(false);
  });

  it('gives each role the sidebar sections of the template', () => {
    const labels = (role: Role) => navSectionsFor(role).map((s) => s.label);
    expect(labels('Admin')).toEqual(['Overview', 'Administration', 'Safety']);
    expect(labels('SafetyManager')).toEqual(['Overview', 'Operations', 'Admin']);
    expect(labels('Driver')).toEqual(['My driving', 'Account']);
    expect(navSectionsFor(null)).toEqual([]);
  });

  it('shows each role only its own links', () => {
    const paths = (role: Role | null) => navLinksFor(role).map((l) => l.path);
    expect(paths('Driver')).toEqual([
      '/scorecard',
      '/my-trip',
      '/trips',
      '/events',
      '/coaching',
      '/leaderboard',
      '/profile',
      '/notifications',
    ]);
    expect(paths('SafetyManager')).toContain('/score-rules');
    expect(paths('SafetyManager')).not.toContain('/users');
    expect(paths('SafetyManager')).not.toContain('/jobs');
    expect(paths('Admin')).toContain('/users');
    expect(paths('Admin')).not.toContain('/scorecard');
    expect(paths(null)).toEqual([]);
  });

  it('links only to pages the role may open', () => {
    const byPath = protectedRoutes();
    for (const role of ACCESS.everyone) {
      for (const link of navLinksFor(role)) {
        const route = byPath.get(link.path.slice(1));
        expect(route, link.path).toBeDefined();
        expect(hasRole(role, route!.data?.['roles']), `${role} ${link.path}`).toBe(true);
      }
    }
  });

  it('sends every role home to a page the role may open', () => {
    const byPath = protectedRoutes();
    for (const role of ACCESS.everyone) {
      const route = byPath.get(homeUrlFor(role).slice(1));
      expect(route, role).toBeDefined();
      expect(hasRole(role, route!.data?.['roles'])).toBe(true);
    }
  });
});
