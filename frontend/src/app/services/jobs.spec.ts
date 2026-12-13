import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { JobQueued } from '../models/job.models';
import { JobsApi, hangfireUrl } from './jobs';

describe('JobsApi', () => {
  let api: JobsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(JobsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists the recurring jobs', () => {
    api.list().subscribe();
    const req = http.expectOne('/api/admin/jobs');
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('runs a job now', () => {
    let queued: JobQueued | undefined;
    api.run('weekly-scorecard').subscribe((q) => (queued = q));
    const req = http.expectOne('/api/admin/jobs/weekly-scorecard');
    expect(req.request.method).toBe('POST');
    const answer = {
      jobId: '42',
      job: 'weekly-scorecard',
      dashboardUrl: '/hangfire/jobs/details/42',
    };
    req.flush(answer, { status: 202, statusText: 'Accepted' });
    expect(queued).toEqual(answer);
  });
});

describe('hangfireUrl', () => {
  it('adds the encoded token so the dashboard can sign the Admin in', () => {
    expect(hangfireUrl('a.b+c')).toBe('/hangfire?access_token=a.b%2Bc');
    expect(hangfireUrl('t', '/hangfire/jobs/details/42')).toBe(
      '/hangfire/jobs/details/42?access_token=t',
    );
  });

  it('opens the plain dashboard without a token', () => {
    expect(hangfireUrl(null)).toBe('/hangfire');
  });
});
