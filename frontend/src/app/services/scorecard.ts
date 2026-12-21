import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import type { DriverScorecardDto } from '../models/scorecard.models';

@Injectable({ providedIn: 'root' })
export class ScorecardApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/api/scorecard`;

  /** Drivers must use the authenticated identity rather than supplying a driver ID. */
  mine() {
    return this.http.get<DriverScorecardDto>(`${this.base}/me`);
  }

  /** Staff only; the API checks the caller's role. */
  forDriver(driverId: number) {
    return this.http.get<DriverScorecardDto>(`${this.base}/${driverId}`);
  }
}
