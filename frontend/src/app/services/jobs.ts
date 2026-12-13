import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { JobId, JobQueued } from '../models/job.models';
import { RecurringJobStatus } from '../models/shell.models';

/** The Hangfire dashboard path on the API (HangfireDashboardAuthorization.Path). */
export const HANGFIRE_PATH = '/hangfire';

/**
 * Link that opens a Hangfire dashboard page for the Admin. The dashboard is not an Angular page, so it cannot use
 * the Authorization header: the API reads the token from `access_token` once and keeps it in an HttpOnly cookie
 * limited to /hangfire.
 */
export function hangfireUrl(token: string | null, path: string = HANGFIRE_PATH): string {
  const url = `${environment.apiBaseUrl}${path}`;
  return token ? `${url}?access_token=${encodeURIComponent(token)}` : url;
}

/** Recurring background jobs (brief §6.2, #23): their state, and "run now" for the Admin. */
@Injectable({ providedIn: 'root' })
export class JobsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/admin/jobs`;

  /** GET /api/admin/jobs: schedule, last run, last result and next run of every job. */
  list(): Observable<RecurringJobStatus[]> {
    return this.http.get<RecurringJobStatus[]>(this.baseUrl);
  }

  /** POST /api/admin/jobs/{job}: queues the job now (202) instead of waiting for its schedule. */
  run(job: JobId): Observable<JobQueued> {
    return this.http.post<JobQueued>(`${this.baseUrl}/${job}`, null);
  }
}
