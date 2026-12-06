import { Route } from '@angular/router';
import { routes } from '../app.routes';
import { ACCESS, NAV_LINKS, hasRole, homeUrlFor, navLinksFor, navSectionsFor } from './navigation';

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

  it('shows each role only its own links', () => {
    const paths = (role: Parameters<typeof navLinksFor>[0]) => navLinksFor(role).map((l) => l.path);
    expect(paths('Driver')).toEqual(['/scorecard', '/my-trip', '/trips', '/events', '/coaching']);
    expect(paths('SafetyManager')).toContain('/score-rules');
    expect(paths('SafetyManager')).not.toContain('/users');
    expect(paths('Admin')).toContain('/users');
    expect(paths('Admin')).not.toContain('/scorecard');
    expect(paths(null)).toEqual([]);
  });

  it('protects every linked page with the same roles as its link', () => {
    const byPath = protectedRoutes();
    for (const link of NAV_LINKS) {
      const route = byPath.get(link.path.slice(1));
      expect(route, link.path).toBeDefined();
      const routeRoles =
        (route!.data?.['roles'] as readonly string[] | undefined) ?? ACCESS.everyone;
      expect([...routeRoles].sort(), link.path).toEqual([...link.roles].sort());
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

  it('groups the links into sidebar sections', () => {
    const sections = (role: Parameters<typeof navSectionsFor>[0]) =>
      navSectionsFor(role).map((s) => [s.label, s.links.map((l) => l.label)]);
    expect(sections('Driver')).toEqual([
      ['Overview', ['My scorecard', 'My trip']],
      ['Operations', ['Trips', 'Events', 'Coaching']],
    ]);
    expect(sections('SafetyManager').map(([label]) => label)).toEqual([
      'Overview',
      'Operations',
      'Admin',
    ]);
    expect(
      navSectionsFor('SafetyManager')
        .find((s) => s.id === 'admin')
        ?.links.map((l) => l.path),
    ).toEqual(['/score-rules']);
    expect(navSectionsFor(null)).toEqual([]);
  });
});
