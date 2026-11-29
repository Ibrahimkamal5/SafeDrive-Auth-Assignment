import { Routes } from '@angular/router';

/**
 * Client-side routes. Every page is lazy-loaded so the first download stays small.
 * The login page and the route guards are added by #6 and #7.
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'SafeDrive', loadComponent: () => import('./pages/home/home').then((m) => m.Home) },
  { path: '**', title: 'Page not found · SafeDrive', loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound) },
];
