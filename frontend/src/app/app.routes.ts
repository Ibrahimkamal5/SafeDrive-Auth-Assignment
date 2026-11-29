import { Routes } from '@angular/router';
import { Shell } from './layout/shell/shell';

/**
 * Pages inside the shell get the navbar. Each feature is lazy-loaded so the first download stays small.
 * Guards and the login page are added by #6 and #7.
 */
export const routes: Routes = [
  {
    path: '',
    component: Shell,
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./features/home/home').then((m) => m.Home) },
    ],
  },
  { path: '**', loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound) },
];
