import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { PagedResult } from '../models/api.models';
import type {
  DrivingEventDto,
  DrivingEventQuery,
  ReviewDisputeRequest,
  SubmitDisputeRequest,
} from '../models/driving-event.models';

@Injectable({
  providedIn: 'root',
})
export class EventsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

private readonly endpoint = `${this.baseUrl}/api/events`;
  getEvents(query: DrivingEventQuery) {
    let params = new HttpParams();

    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') {
        continue;
      }

      params = params.set(key, String(value));
    }

    return this.http.get<PagedResult<DrivingEventDto>>(
      this.endpoint,
      { params },
    );
  }

  markReviewed(eventId: number) {
    return this.http.post<DrivingEventDto>(
      `${this.endpoint}/${eventId}/mark-reviewed`,
      null,
    );
  }

  submitDispute(eventId: number, request: SubmitDisputeRequest) {
    return this.http.post<DrivingEventDto>(
      `${this.endpoint}/${eventId}/dispute`,
      request,
    );
  }

  acceptDispute(eventId: number) {
    return this.http.post<DrivingEventDto>(
      `${this.endpoint}/${eventId}/accept`,
      null,
    );
  }

  dismissDispute(
    eventId: number,
    request: ReviewDisputeRequest,
  ) {
    return this.http.post<DrivingEventDto>(
      `${this.endpoint}/${eventId}/dismiss`,
      request,
    );
  }
}