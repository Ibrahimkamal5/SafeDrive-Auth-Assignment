import { Routes } from '@angular/router';

/**
 * Client-side routes. Every page is lazy-loaded so the first download stays small.
 * Route guards by role are added by #7.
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
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'change-password',
    title: 'Change password · SafeDrive',
    loadComponent: () =>
      import('./pages/change-password/change-password').then((m) => m.ChangePassword),
  },
  {
    path: '**',
    title: 'Page not found · SafeDrive',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];
