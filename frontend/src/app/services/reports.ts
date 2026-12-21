import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import type { ScorecardReportQuery } from '../models/report.models';

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);

  /** Use HttpClient (and the existing auth interceptor); never put tokens in download URLs. */
  exportScorecard(query: ScorecardReportQuery) {
    let params = new HttpParams()
      .set('from', query.from)
      .set('to', query.to)
      .set('format', query.format);
    if (query.driverId !== undefined) {
      params = params.set('driverId', query.driverId);
    }
    return this.http.get(`${environment.apiBaseUrl}/api/reports/scorecard`, {
      params,
      observe: 'response',
      responseType: 'blob',
    });
  }
}
