import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type {
  CoachingSessionPage,
  CoachingSessionQuery,
  CoachingSessionDto,
  CreateCoachingSessionRequest,
  RescheduleCoachingSessionRequest,
  CompleteCoachingSessionRequest,
} from '../models/coaching.models';

@Injectable({ providedIn: 'root' })
export class CoachingApi {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/api/coaching-sessions`;

  list(query: CoachingSessionQuery = {}) {
    let params = new HttpParams();

    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return this.http.get<CoachingSessionPage>(this.endpoint, { params });
  }

  create(request: CreateCoachingSessionRequest) {
    return this.http.post<CoachingSessionDto>(this.endpoint, request);
  }

  reschedule(id: number, request: RescheduleCoachingSessionRequest) {
    return this.http.post<CoachingSessionDto>(`${this.endpoint}/${id}/reschedule`, request);
  }

  complete(id: number, request: CompleteCoachingSessionRequest) {
    return this.http.post<CoachingSessionDto>(`${this.endpoint}/${id}/complete`, request);
  }

  markMissed(id: number) {
    return this.http.post<CoachingSessionDto>(`${this.endpoint}/${id}/mark-missed`, null);
  }
}
