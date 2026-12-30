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
    path: 'register',
    title: 'Create account · SafeDrive',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },
  {
    path: 'forgot-password',
    title: 'Forgot password · SafeDrive',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/forgot-password/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'reset-password',
    title: 'Reset password · SafeDrive',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/reset-password/reset-password').then((m) => m.ResetPassword),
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
        loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'notifications',
        title: 'Notifications · SafeDrive',
        data: { heading: 'Notifications', ticket: 'FR-24 (#29)' },
        loadComponent: () =>
          import('./pages/notifications/notifications').then((m) => m.Notifications),
      },
      {
        // Extra feature (brief §10.1): drivers ranked by their 30-day score, and badges.
        path: 'leaderboard',
        title: 'Leaderboard · SafeDrive',
        loadComponent: () => import('./pages/leaderboard/leaderboard').then((m) => m.Leaderboard),
      },
      {
        path: 'trips',
        loadChildren: () => import('./pages/trips/trips.routes').then((m) => m.TRIPS_ROUTES),
      },
      {
        path: 'events',
        title: 'Events · SafeDrive',
        data: { heading: 'Driving events', ticket: 'FR-20, FR-21' },
        loadComponent: () => import('./pages/events/events').then((m) => m.Events),
      },
      {
        path: 'coaching',
        title: 'Coaching · SafeDrive',
        data: { heading: 'Coaching sessions', ticket: 'FR-22, FR-23' },
        loadComponent: () => import('./pages/coaching/coaching').then((m) => m.Coaching),
      },
      // Notification links from the API use /coaching-sessions and /coaching-sessions/{id}.
      { path: 'coaching-sessions', redirectTo: 'coaching', pathMatch: 'full' },
      { path: 'coaching-sessions/:id', redirectTo: 'coaching' },
      // Dispute and High-severity notifications link to /events/{id}; the events page lists the event
      // (staff open on the disputes waiting for a decision).
      { path: 'events/:id', redirectTo: 'events' },

      // Driver
      {
        path: 'scorecard',
        title: 'My scorecard · SafeDrive',
        data: { roles: ACCESS.driver },
        loadComponent: () => import('./pages/scorecard/scorecard').then((m) => m.Scorecard),
      },
      {
        path: 'my-trip',
        title: 'My trip · SafeDrive',
        data: { roles: ACCESS.driver },
        loadComponent: () => import('./pages/my-trip/my-trip').then((m) => m.MyTrip),
      },

      // Admin and Safety Manager
      {
        path: 'dashboard',
        title: 'Dashboard · SafeDrive',
        data: { roles: ACCESS.staff },
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'monitoring',
        title: 'Live monitoring · SafeDrive',
        data: { roles: ACCESS.staff },
        loadComponent: () =>
          import('./pages/live-monitoring/live-monitoring').then((m) => m.LiveMonitoring),
      },
      {
        // The list (FR-09) and the driver's scorecard (FR-27), lazy-loaded as one section.
        path: 'drivers',
        data: { roles: ACCESS.staff },
        loadChildren: () => import('./pages/drivers/drivers.routes').then((m) => m.DRIVERS_ROUTES),
      },
      {
        path: 'score-rules',
        title: 'Score rules · SafeDrive',
        data: { roles: ACCESS.staff, heading: 'Score rules', ticket: 'FR-08' },
        loadComponent: () => import('./pages/score-rules/score-rules').then((m) => m.ScoreRules),
      },

      // Admin only
      {
        // The list (FR-06) and the new-account form (FR-01), lazy-loaded as one section.
        path: 'users',
        data: { roles: ACCESS.admin },
        loadChildren: () => import('./pages/users/users.routes').then((m) => m.USERS_ROUTES),
      },
      {
        path: 'vehicles',
        data: { roles: ACCESS.admin },
        loadChildren: () =>
          import('./pages/vehicles/vehicles.routes').then((m) => m.VEHICLES_ROUTES),
      },
      {
        path: 'jobs',
        title: 'Background jobs · SafeDrive',
        data: { roles: ACCESS.admin },
        loadComponent: () => import('./pages/jobs/jobs').then((m) => m.Jobs),
      },
      {
        // Extra feature (brief §10.1): who changed what, and when.
        path: 'audit-log',
        title: 'Audit log · SafeDrive',
        data: { roles: ACCESS.admin },
        loadComponent: () => import('./pages/audit-log/audit-log').then((m) => m.AuditLog),
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found · SafeDrive',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
