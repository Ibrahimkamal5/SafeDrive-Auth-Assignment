
import { Routes } from '@angular/router';
import { ACCESS } from '../../helpers/navigation';
import { Vehicles } from './vehicles';

export const VEHICLES_ROUTES: Routes = [
  {
    path: '',
    title: 'Vehicles · SafeDrive',
    data: { roles: ACCESS.admin },
    component: Vehicles,
  },
];
