import { PagedQuery } from './api.models';

export type VehicleType = 'Van' | 'Truck' | 'Car';

export interface VehicleDto {
  id: number;
  plateNumber: string;
  model: string;
  type: VehicleType;
  year: number;
  photoUrl: string | null;
}

export interface SaveVehicleDto {
  plateNumber: string;
  model: string;
  type: VehicleType;
  year: number;
}

export interface VehicleQuery extends PagedQuery {
  type?: VehicleType;
}
