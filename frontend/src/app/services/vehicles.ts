
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { PagedResult } from '../models/api.models';
import {
  VehicleDto,
  VehicleQuery,
  SaveVehicleDto
} from '../models/vehicle.models';

@Injectable({
  providedIn: 'root'
})
export class VehiclesApi {
  private readonly http = inject(HttpClient);

  private readonly baseUrl = `${environment.apiBaseUrl}/api/vehicles`;

  // Get vehicles with search, filter, sorting and pagination
  list(query: VehicleQuery = {}): Observable<PagedResult<VehicleDto>> {
    let params = new HttpParams();

    for (const [key, value] of Object.entries(query)) {
      const text = typeof value === 'string' ? value.trim() : value;

      if (text !== undefined && text !== null && text !== '') {
        params = params.set(key, String(text));
      }
    }

    return this.http.get<PagedResult<VehicleDto>>(this.baseUrl, { params });
  }

  // Get one vehicle
  getById(id: number): Observable<VehicleDto> {
    return this.http.get<VehicleDto>(`${this.baseUrl}/${id}`);
  }

  // Create a vehicle
  create(request: SaveVehicleDto): Observable<VehicleDto> {
    return this.http.post<VehicleDto>(this.baseUrl, request);
  }

  // Update a vehicle
  update(id: number, request: SaveVehicleDto): Observable<VehicleDto> {
    return this.http.put<VehicleDto>(`${this.baseUrl}/${id}`, request);
  }

  // Delete a vehicle
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  // Upload or replace vehicle photo
  uploadPhoto(id: number, file: File): Observable<VehicleDto> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post<VehicleDto>(
      `${this.baseUrl}/${id}/photo`,
      formData
    );
  }
}
