import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { PagedResult } from '../models/api.models';
import type { NotificationItem } from '../models/shell.models';

export interface NotificationQuery {
  page?: number;
  pageSize?: number;
  unreadOnly?: boolean;
}

@Injectable({ providedIn: 'root' })
export class NotificationsApi {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/api/notifications`;

  list(query: NotificationQuery = {}): Observable<PagedResult<NotificationItem>> {
    let params = new HttpParams();

    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return this.http.get<PagedResult<NotificationItem>>(this.endpoint, {
      params,
    });
  }

  markRead(id: number): Observable<void> {
    return this.http.post<void>(`${this.endpoint}/${id}/read`, null);
  }

  markAllRead(): Observable<void> {
    return this.http.post<void>(`${this.endpoint}/read-all`, null);
  }
}
