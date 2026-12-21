import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error';
import type { ScorecardReportQuery } from '../models/report.models';

const DAY_MS = 86400000;
const MAX_REPORT_DAYS = 366;
const MIME_TYPES = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;

/** Default to the last 30 calendar days, including today, just like the backend. */
export function defaultReportDates(now = new Date()): { from: string; to: string } {
  const to = now.toISOString().slice(0, 10);
  const from = new Date(Date.parse(to + 'T00:00:00Z') - 29 * DAY_MS).toISOString().slice(0, 10);
  return { from, to };
}

function utcDay(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return null;
  const ms = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? ms : null;
}

/** Validate the same inclusive date range as ScorecardService before requesting a file. */
export function reportDateError(from: string, to: string): string | null {
  const start = utcDay(from);
  const end = utcDay(to);
  if (start === null || end === null) return 'Enter valid start and end dates.';
  if (start > end) return 'The start date must be on or before the end date.';
  if ((end - start) / DAY_MS + 1 > MAX_REPORT_DAYS) return 'The period can cover at most 366 days.';
  return null;
}

/** Prefer the server's Content-Disposition filename, with a safe deterministic fallback. */
export function scorecardFilename(disposition: string | null, query: ScorecardReportQuery): string {
  const fallback = `safedrive-scorecard-${query.from.replaceAll('-', '')}-${query.to.replaceAll('-', '')}.${query.format}`;
  let name: string | undefined;
  if (disposition) {
    const extended = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition);
    if (extended) {
      try {
        name = decodeURIComponent(extended[1].trim());
      } catch {
        /* use plain filename */
      }
    }
    if (!name) {
      const plain = /filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(disposition);
      name = (plain?.[1] ?? plain?.[2])?.trim();
    }
  }
  // Do not trust paths, control characters, or an extension different from the requested format.
  return name && !/[\\/\x00-\x1F\x7F]/.test(name) && name.toLowerCase().endsWith('.' + query.format)
    ? name
    : fallback;
}

/** Download the actual binary response rather than rebuilding the report in the browser. */
export function saveScorecardFile(response: HttpResponse<Blob>, query: ScorecardReportQuery): void {
  const blob = response.body;
  const type = (response.headers.get('Content-Type') || blob?.type || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (
    !blob ||
    blob.size === 0 ||
    (type && type !== MIME_TYPES[query.format] && type !== 'application/octet-stream')
  ) {
    throw new Error('The server did not return a valid report file. Please try again.');
  }
  const url = URL.createObjectURL(blob);
  const revoke = URL.revokeObjectURL.bind(URL);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = scorecardFilename(response.headers.get('Content-Disposition'), query);
  anchor.style.display = 'none';
  try {
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    // Let the browser begin reading the object URL before releasing it.
    setTimeout(() => revoke(url), 1000);
  }
}

/** File requests receive even ProblemDetails error bodies as Blob rather than JSON. */
export async function reportExportError(error: unknown): Promise<string> {
  if (error instanceof HttpErrorResponse && error.error instanceof Blob) {
    try {
      const text = await error.error.text();
      const body = JSON.parse(text);
      return apiErrorMessage(
        new HttpErrorResponse({
          error: body,
          status: error.status,
          statusText: error.statusText,
          url: error.url ?? undefined,
        }),
        'Could not export the scorecard. Please try again.',
      );
    } catch {
      // A server or proxy may return a non-JSON error page; do not display it as HTML.
      return apiErrorMessage(error, 'Could not export the scorecard. Please try again.');
    }
  }
  if (error instanceof Error && !(error instanceof HttpErrorResponse)) return error.message;
  return apiErrorMessage(error, 'Could not export the scorecard. Please try again.');
}
