import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './guards/auth-guard';
import { ACCESS } from './helpers/navigation';

/** Placeholder for a page that is not built yet; its ticket replaces it with the real component. */
const comingSoon = () => import('./pages/coming-soon/coming-soon').then((m) => m.ComingSoon);

/**
 * Client-side routes. Every page is lazy-loaded so the first download stays small.
 *
 * Pages inside the protected group need a signed-in user (authGuard, FR-04). `data.roles` limits a page to some
 * roles, using the same lists as the sidebar links (helpers/navigation.ts). The API enforces the same roles, so
 * the guards only decide what the user sees.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'SafeDrive',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'login',
    title: 'Sign in · SafeDrive',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'forbidden',
    title: 'Access denied · SafeDrive',
    loadComponent: () => import('./pages/forbidden/forbidden').then((m) => m.Forbidden),
  },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      {
        path: 'change-password',
        title: 'Change password · SafeDrive',
        loadComponent: () =>
          import('./pages/change-password/change-password').then((m) => m.ChangePassword),
      },

      {
        path: 'ui-kit',
        title: 'UI kit · SafeDrive',
        loadComponent: () => import('./pages/ui-kit/ui-kit').then((m) => m.UiKit),
      },

      // Every role (Driver: own records only, filtered by the API)
      {
        path: 'profile',
        title: 'My profile · SafeDrive',
        data: { heading: 'My profile', ticket: 'FR-05' },
        loadComponent: comingSoon,
      },
      {
        path: 'notifications',
        title: 'Notifications · SafeDrive',
        data: { heading: 'Notifications', ticket: 'FR-24 (#29)' },
        loadComponent: comingSoon,
      },
      {
        path: 'trips',
        title: 'Trips · SafeDrive',
        data: { heading: 'Trips', ticket: 'FR-13 (#17)' },
        loadComponent: comingSoon,
      },
      {
        path: 'trips/:id',
        title: 'Trip details · SafeDrive',
        data: { heading: 'Trip details', ticket: 'FR-14 (#18)' },
        loadComponent: comingSoon,
      },
      {
        path: 'events',
        title: 'Events · SafeDrive',
        data: { heading: 'Driving events', ticket: 'FR-20, FR-21' },
        loadComponent: comingSoon,
      },
      {
        path: 'coaching',
        title: 'Coaching · SafeDrive',
        data: { heading: 'Coaching sessions', ticket: 'FR-22, FR-23' },
        loadComponent: comingSoon,
      },

      // Driver
      {
        path: 'scorecard',
        title: 'My scorecard · SafeDrive',
        data: { roles: ACCESS.driver, heading: 'My scorecard', ticket: 'FR-27 (#32)' },
        loadComponent: comingSoon,
      },
      {
        path: 'my-trip',
        title: 'My trip · SafeDrive',
        data: { roles: ACCESS.driver, heading: 'My trip', ticket: 'FR-10, FR-12 (#16)' },
        loadComponent: comingSoon,
      },

      // Admin and Safety Manager
      {
        path: 'dashboard',
        title: 'Dashboard · SafeDrive',
        data: { roles: ACCESS.staff, heading: 'Dashboard', ticket: 'FR-25, FR-26 (#30, #31)' },
        loadComponent: comingSoon,
      },
      {
        path: 'monitoring',
        title: 'Live monitoring · SafeDrive',
        data: { roles: ACCESS.staff },
        loadComponent: () =>
          import('./pages/live-monitoring/live-monitoring').then((m) => m.LiveMonitoring),
      },
      {
        path: 'drivers',
        title: 'Drivers · SafeDrive',
        data: { roles: ACCESS.staff, heading: 'Drivers', ticket: 'FR-09 (#12)' },
        loadComponent: comingSoon,
      },
      {
        path: 'drivers/:id',
        title: 'Driver scorecard · SafeDrive',
        data: { roles: ACCESS.staff, heading: 'Driver scorecard', ticket: 'FR-27 (#32)' },
        loadComponent: comingSoon,
      },
      {
        path: 'score-rules',
        title: 'Score rules · SafeDrive',
        data: { roles: ACCESS.staff, heading: 'Score rules', ticket: 'FR-08' },
        loadComponent: comingSoon,
      },

      // Admin only
      {
        path: 'users',
        title: 'Users · SafeDrive',
        data: { roles: ACCESS.admin, heading: 'Users', ticket: 'FR-01, FR-06' },
        loadComponent: comingSoon,
      },
      {
        path: 'vehicles',
        title: 'Vehicles · SafeDrive',
        data: { roles: ACCESS.admin, heading: 'Vehicles', ticket: 'FR-07' },
        loadComponent: comingSoon,
      },
      {
        path: 'jobs',
        title: 'Background jobs · SafeDrive',
        data: { roles: ACCESS.admin, heading: 'Background jobs', ticket: '§6.2 (#23)' },
        loadComponent: comingSoon,
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found · SafeDrive',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
