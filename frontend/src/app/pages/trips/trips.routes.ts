import { Routes } from '@angular/router';
import { TripDetails } from '../trip-details/trip-details';
import { Trips } from './trips';

/**
 * The trips section (every role; a driver gets only their own trips from the API), loaded on first visit with
 * loadChildren: the list and the trip details download together, in one chunk.
 */
export const TRIPS_ROUTES: Routes = [
  {
    path: '',
    title: 'Trips · SafeDrive',
    component: Trips,
  },
  {
    path: ':id',
    title: 'Trip details · SafeDrive',
    component: TripDetails,
  },
];
