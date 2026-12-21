import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { DashboardKpiDto, EventTypeCountDto, FleetScoreWeekDto } from '../models/dashboard.models';

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/api/dashboard`;

  kpis() {
    return this.http.get<DashboardKpiDto>(`${this.base}/kpis`);
  }

  weeklyFleetScore() {
    return this.http.get<FleetScoreWeekDto[]>(`${this.base}/fleet-score-weekly`, {
      params: { weeks: 8 },
    });
  }

  eventsByType() {
    return this.http.get<EventTypeCountDto[]>(`${this.base}/events-by-type`, {
      params: { days: 30 },
    });
  }
}
