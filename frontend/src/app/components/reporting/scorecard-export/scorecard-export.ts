import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, finalize, from, map } from 'rxjs';
import { Icon } from '../../ui/icon/icon';
import { Panel } from '../../ui/panel/panel';
import {
  defaultReportDates,
  reportDateError,
  reportExportError,
  saveScorecardFile,
} from '../../../helpers/scorecard-report';
import type {
  ReportFormat,
  ReportScope,
  ScorecardReportQuery,
} from '../../../models/report.models';
import { ReportsApi } from '../../../services/reports';

/**
 * Scorecard export (FR-28): a date range and Excel / PDF buttons. Downloads the file the API builds
 * (GET /api/reports/scorecard) for the whole fleet, one driver or the signed-in driver.
 */
@Component({
  selector: 'app-scorecard-export',
  imports: [Icon, Panel],
  templateUrl: './scorecard-export.html',
  styleUrl: './scorecard-export.css',
})
export class ScorecardExport {
  readonly scope = input.required<ReportScope>();
  readonly driverId = input<number>();

  private readonly api = inject(ReportsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly defaults = defaultReportDates();

  protected readonly from = signal(this.defaults.from);
  protected readonly to = signal(this.defaults.to);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly downloading = signal<ReportFormat | null>(null);
  protected readonly validation = computed(() => reportDateError(this.from(), this.to()));

  protected changeDate(field: 'from' | 'to', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this[field].set(value);
    this.error.set(null);
    this.success.set(null);
  }

  protected download(format: ReportFormat): void {
    if (this.downloading() || this.validation()) return;
    this.error.set(null);
    this.success.set(null);
    const id = this.driverId();
    if (
      this.scope() === 'driver' &&
      (id === undefined || !Number.isInteger(id) || id < 1 || id > 2147483647)
    ) {
      this.error.set('Select a valid driver before exporting.');
      return;
    }
    const query: ScorecardReportQuery = {
      from: this.from(),
      to: this.to(),
      format,
      ...(this.scope() === 'driver' ? { driverId: id } : {}),
    };

    this.downloading.set(format);
    this.api
      .exportScorecard(query)
      .pipe(
        map((response) => {
          saveScorecardFile(response, query);
          return { ok: true as const };
        }),
        catchError((error: unknown) =>
          from(reportExportError(error)).pipe(map((message) => ({ ok: false as const, message }))),
        ),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.downloading.set(null)),
      )
      .subscribe((result) => {
        if (result.ok) this.success.set(`${format === 'xlsx' ? 'Excel' : 'PDF'} download started.`);
        else this.error.set(result.message);
      });
  }
}
