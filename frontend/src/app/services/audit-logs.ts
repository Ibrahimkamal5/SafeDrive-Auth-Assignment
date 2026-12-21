import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import type { PagedResult } from '../models/api.models';
import type { AuditActorDto, AuditLogDto, AuditLogQuery } from '../models/audit-log.models';

/** Audit log for the Admin (brief §10.1): GET /api/audit-logs. */
@Injectable({ providedIn: 'root' })
export class AuditLogsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/audit-logs`;

  /** One page of the log, newest first. Empty filters are left out. */
  list(query: AuditLogQuery = {}): Observable<PagedResult<AuditLogDto>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<PagedResult<AuditLogDto>>(this.baseUrl, { params });
  }

  /** The users who appear in the log, for the user filter. */
  actors(): Observable<AuditActorDto[]> {
    return this.http.get<AuditActorDto[]>(`${this.baseUrl}/actors`);
  }
}
