import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { PagedResult } from '../models/api.models';
import { DriverDto, DriverQuery } from '../models/driver.models';

/** Drivers for Admins and Safety Managers (FR-09): server-side paging, search, risk filter and sorting. */
@Injectable({ providedIn: 'root' })
export class DriversApi {
  private readonly http = inject(HttpClient);

  /** GET /api/drivers. Empty values are left out, so the API applies its defaults. */
  list(query: DriverQuery = {}): Observable<PagedResult<DriverDto>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      const text = typeof value === 'string' ? value.trim() : value;
      if (text !== undefined && text !== null && text !== '') {
        params = params.set(key, String(text));
      }
    }
    return this.http.get<PagedResult<DriverDto>>(`${environment.apiBaseUrl}/api/drivers`, {
      params,
    });
  }
}
