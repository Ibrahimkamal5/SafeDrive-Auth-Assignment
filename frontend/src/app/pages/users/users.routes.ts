import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { ACCESS } from '../../helpers/navigation';
import { Users } from './users';

/**
 * The users section (Admin only), loaded on first visit with loadChildren. The new-account form is lazy-loaded on
 * its own, because most visits only use the list.
 */
export const USERS_ROUTES: Routes = [
  {
    path: '',
    title: 'Users · SafeDrive',
    data: { roles: ACCESS.admin },
    component: Users,
  },
  {
    path: 'new',
    title: 'New account · SafeDrive',
    data: { roles: ACCESS.admin },
    loadComponent: () => import('./new-user/new-user').then((m) => m.NewUser),
  },
  {
    // The "Account locked" notification links to /users/{id}: open the list on the locked accounts,
    // where the Admin can unlock it.
    path: ':id',
    redirectTo: () => inject(Router).parseUrl('/users?status=locked'),
  },
];
