import { Routes } from '@angular/router';
import { ACCESS } from '../../helpers/navigation';
import { Drivers } from './drivers';

/**
 * The drivers section (Admins and Safety Managers), loaded on first visit with loadChildren: the list and the
 * driver's scorecard download together, in one chunk.
 */
export const DRIVERS_ROUTES: Routes = [
  {
    path: '',
    title: 'Drivers · SafeDrive',
    data: { roles: ACCESS.staff },
    component: Drivers,
  },
  {
    path: ':id',
    title: 'Driver scorecard · SafeDrive',
    data: { roles: ACCESS.staff },
    loadComponent: () => import('../scorecard/scorecard').then((m) => m.Scorecard),
  },
];
