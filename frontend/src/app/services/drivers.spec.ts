import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PagedResult } from '../models/api.models';
import { DriverDto } from '../models/driver.models';
import { DriversApi } from './drivers';

describe('DriversApi', () => {
  let api: DriversApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(DriversApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends the search, filter, sort and page as query parameters', () => {
    let result: PagedResult<DriverDto> | undefined;
    api
      .list({
        search: '  omar ',
        riskLevel: 'NoData',
        sortBy: 'score',
        sortDirection: 'desc',
        page: 2,
        pageSize: 20,
      })
      .subscribe((r) => (result = r));

    const req = http.expectOne((r) => r.url === '/api/drivers');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('search')).toBe('omar');
    expect(req.request.params.get('riskLevel')).toBe('NoData');
    expect(req.request.params.get('sortBy')).toBe('score');
    expect(req.request.params.get('sortDirection')).toBe('desc');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('pageSize')).toBe('20');

    req.flush({ items: [], page: 2, pageSize: 20, totalCount: 0, totalPages: 0 });
    expect(result?.page).toBe(2);
  });

  it('leaves out empty values so the API uses its defaults', () => {
    api.list({ search: '   ', riskLevel: undefined }).subscribe();

    const req = http.expectOne((r) => r.url === '/api/drivers');
    expect(req.request.params.keys()).toEqual([]);
    req.flush({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 });
  });
});
