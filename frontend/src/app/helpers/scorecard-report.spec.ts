import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import type { ScorecardReportQuery } from '../models/report.models';
import {
  defaultReportDates,
  reportDateError,
  reportExportError,
  saveScorecardFile,
  scorecardFilename,
} from './scorecard-report';

const query: ScorecardReportQuery = { from: '2026-11-01', to: '2026-11-30', format: 'pdf' };

describe('Scorecard report helpers (FR-28)', () => {
  it('defaults to 30 inclusive calendar days using UTC across month boundaries', () => {
    expect(defaultReportDates(new Date('2026-03-01T00:30:00Z'))).toEqual({
      from: '2026-01-31',
      to: '2026-03-01',
    });
  });

  it('accepts a single-day range and exactly 366 days', () => {
    expect(reportDateError('2026-11-01', '2026-11-01')).toBeNull();
    expect(reportDateError('2024-01-01', '2024-12-31')).toBeNull();
  });

  it('rejects reversed, too-long, absent and impossible dates', () => {
    expect(reportDateError('2026-11-02', '2026-11-01')).toContain('on or before');
    expect(reportDateError('2024-01-01', '2025-01-01')).toContain('366 days');
    expect(reportDateError('', '2026-11-01')).toContain('valid');
    expect(reportDateError('2026-02-30', '2026-03-01')).toContain('valid');
    expect(reportDateError('2026-2-1', '2026-03-01')).toContain('valid');
    expect(reportDateError('0000-01-01', '0000-01-10')).toContain('valid');
  });

  it('uses the server name including UTF-8 filenames; falls back to a safe name', () => {
    expect(scorecardFilename('attachment; filename="scorecard.pdf"', query)).toBe('scorecard.pdf');
    expect(
      scorecardFilename(
        "attachment; filename=old.pdf; filename*=UTF-8''scorecard%20November.pdf",
        query,
      ),
    ).toBe('scorecard November.pdf');
    expect(scorecardFilename('attachment; filename="../wrong.pdf"', query)).toBe(
      'safedrive-scorecard-20261101-20261130.pdf',
    );
    expect(scorecardFilename('attachment; filename="wrong.xlsx"', query)).toBe(
      'safedrive-scorecard-20261101-20261130.pdf',
    );
    expect(scorecardFilename(null, query)).toBe('safedrive-scorecard-20261101-20261130.pdf');
  });

  it('refuses empty or unexpected content instead of downloading it', () => {
    expect(() => saveScorecardFile(new HttpResponse({ body: new Blob([]) }), query)).toThrow(
      'valid report file',
    );
    expect(() =>
      saveScorecardFile(
        new HttpResponse({
          body: new Blob(['{}'], { type: 'application/json' }),
          headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
        }),
        query,
      ),
    ).toThrow('valid report file');
  });

  it('decodes the backend ProblemDetails blob and keeps validation messages', async () => {
    const body = new Blob([JSON.stringify({ errors: { From: ['Date range is invalid.'] } })], {
      type: 'application/problem+json',
    });
    const error = new HttpErrorResponse({ error: body, status: 400 });
    expect(await reportExportError(error)).toBe('Date range is invalid.');
  });
});
