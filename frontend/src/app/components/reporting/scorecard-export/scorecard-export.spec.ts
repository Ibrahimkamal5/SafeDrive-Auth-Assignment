import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from '../../../interceptors/auth-interceptor';
import type { ReportScope } from '../../../models/report.models';
import { ScorecardExport } from './scorecard-export';

describe('ScorecardExport (FR-28)', () => {
  let fixture: ComponentFixture<ScorecardExport>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const downloadNames: string[] = [];
  const createObjectURL = vi.fn(() => 'blob:test-file');
  const revokeObjectURL = vi.fn();
  const pdf = () => new Blob(['%PDF-1.7'], { type: 'application/pdf' });
  const xlsx = () =>
    new Blob(['PK'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

  function open(scope: ReportScope, driverId?: number) {
    fixture = TestBed.createComponent(ScorecardExport);
    fixture.componentRef.setInput('scope', scope);
    fixture.componentRef.setInput('driverId', driverId);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }
  function date(field: 'from' | 'to', value: string) {
    const node = el.querySelector<HTMLInputElement>('#scorecard-report-' + field)!;
    node.value = value;
    node.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }
  function selectDates() {
    date('from', '2026-11-01');
    date('to', '2026-11-30');
  }
  const buttons = () => Array.from(el.querySelectorAll<HTMLButtonElement>('button'));
  const request = (): TestRequest => http.expectOne((req) => req.url === '/api/reports/scorecard');
  async function stable() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    downloadNames.length = 0;
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    const NativeURL = URL;
    vi.stubGlobal(
      'URL',
      class extends NativeURL {
        static override createObjectURL = createObjectURL;
        static override revokeObjectURL = revokeObjectURL;
      },
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadNames.push(this.download);
    });
    localStorage.setItem(
      'safedrive.session',
      JSON.stringify({
        token: 'export-token',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        user: { id: 7, role: 'Admin', mustChangePassword: false },
      }),
    );
    TestBed.configureTestingModule({
      imports: [ScorecardExport],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('downloads an Excel report for a staff-selected driver using the actual API filename', async () => {
    open('driver', 42);
    selectDates();
    buttons()[0].click();
    fixture.detectChanges();
    const req = request();
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.headers.get('Authorization')).toBe('Bearer export-token');
    expect(req.request.params.get('driverId')).toBe('42');
    expect(req.request.params.get('from')).toBe('2026-11-01');
    expect(req.request.params.get('to')).toBe('2026-11-30');
    expect(req.request.params.get('format')).toBe('xlsx');
    expect(buttons().every((button) => button.disabled)).toBe(true);
    expect(el.textContent).toContain('Preparing download');
    // The pending call must not start a duplicate request.
    buttons()[1].click();
    http.expectNone((req) => req.url === '/api/reports/scorecard');
    const body = xlsx();
    req.flush(body, { headers: { 'Content-Disposition': 'attachment; filename="selected.xlsx"' } });
    await stable();
    expect(createObjectURL).toHaveBeenCalledWith(body);
    expect(downloadNames).toEqual(['selected.xlsx']);
    expect(el.textContent).toContain('Excel download started');
    expect(buttons().every((button) => !button.disabled)).toBe(true);
  });

  it('downloads the driver’s own PDF without ever sending a driver ID', async () => {
    open('own', 999);
    selectDates();
    buttons()[1].click();
    const req = request();
    expect(req.request.params.has('driverId')).toBe(false);
    expect(req.request.params.get('format')).toBe('pdf');
    const body = pdf();
    req.flush(body);
    await stable();
    expect(createObjectURL).toHaveBeenCalledWith(body);
    expect(downloadNames).toEqual(['safedrive-scorecard-20261101-20261130.pdf']);
  });

  it('omits driverId for the fleet export', async () => {
    open('fleet');
    selectDates();
    buttons()[0].click();
    const req = request();
    expect(req.request.params.has('driverId')).toBe(false);
    expect(req.request.params.get('format')).toBe('xlsx');
    req.flush(xlsx());
    await stable();
    expect(downloadNames).toEqual(['safedrive-scorecard-20261101-20261130.xlsx']);
  });

  it('prevents invalid date ranges and allows a valid range after correction', async () => {
    open('own');
    date('from', '2026-12-01');
    date('to', '2026-11-30');
    expect(el.textContent).toContain('on or before');
    expect(buttons().every((button) => button.disabled)).toBe(true);
    date('from', '2024-01-01');
    expect(el.textContent).toContain('366 days');
    date('from', '');
    expect(el.textContent).toContain('Enter valid');
    http.expectNone((req) => req.url === '/api/reports/scorecard');
    selectDates();
    expect(buttons().every((button) => !button.disabled)).toBe(true);
  });

  it('shows the API error from a Blob and allows another attempt without a false download', async () => {
    open('driver', 42);
    selectDates();
    buttons()[1].click();
    request().flush(
      new Blob([JSON.stringify({ detail: 'Driver not found.' })], {
        type: 'application/problem+json',
      }),
      {
        status: 404,
        statusText: 'Not Found',
      },
    );
    await vi.waitFor(async () => {
      await stable();
      expect(el.textContent).toContain('Driver not found.');
    });
    expect(downloadNames).toEqual([]);
    expect(buttons().every((button) => !button.disabled)).toBe(true);
    buttons()[1].click();
    request().flush(pdf());
    await stable();
    expect(downloadNames).toHaveLength(1);
  });

  it('never exports all drivers by accident when a selected-driver ID is missing', async () => {
    open('driver');
    selectDates();
    buttons()[0].click();
    await stable();
    expect(el.textContent).toContain('Select a valid driver');
    http.expectNone((req) => req.url === '/api/reports/scorecard');
  });

  it('cancels a pending download when the scorecard page is destroyed', () => {
    open('driver', 42);
    buttons()[0].click();
    const pending = request();
    fixture.destroy();
    expect(pending.cancelled).toBe(true);
    expect(downloadNames).toEqual([]);
  });
});
