import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { hasRole } from '../helpers/navigation';
import { Role } from '../models/user.models';
import { Auth } from '../services/auth';

/**
 * Protects signed-in pages (FR-04). Put it on a route as canActivate (or canActivateChild on a parent) and,
 * when only some roles may open the page, list them in the route data: `data: { roles: ACCESS.staff }`.
 *
 * - Not signed in, or the session expired: go to the login page, which brings the user back afterwards.
 * - Temporary password: every page except /change-password goes to /change-password first (FR-01).
 * - Signed in with a role that is not listed: go to /forbidden.
 *
 * The guard only hides pages. The API checks the same roles on every request, so changing the role in the
 * browser never opens data the user may not see.
 */
export const authGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
) => {
  const auth = inject(Auth);
  const router = inject(Router);

  const hadSession = auth.isLoggedIn();
  if (!auth.hasValidSession()) {
    const queryParams: Record<string, string> = { returnUrl: state.url };
    if (hadSession) {
      queryParams['reason'] = 'expired';
    }
    return router.createUrlTree(['/login'], { queryParams });
  }

  if (auth.mustChangePassword() && !state.url.startsWith('/change-password')) {
    return router.createUrlTree(['/change-password']);
  }

  const allowed = route.data['roles'] as readonly Role[] | undefined;
  return hasRole(auth.role(), allowed) ? true : router.createUrlTree(['/forbidden']);
};

/** For the login page: a user who is already signed in goes to their home page instead. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.hasValidSession() ? inject(Router).parseUrl(auth.homeUrl()) : true;
};
