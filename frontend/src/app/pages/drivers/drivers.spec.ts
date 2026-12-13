import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PagedResult } from '../../models/api.models';
import { DriverDto } from '../../models/driver.models';
import { Drivers } from './drivers';

@Component({ template: 'scorecard' })
class ScorecardStub {}

function driver(id: number, overrides: Partial<DriverDto> = {}): DriverDto {
  return {
    id,
    fullName: `Driver ${id}`,
    email: `driver${id}@safedrive.local`,
    phoneNumber: '0790000000',
    photoUrl: null,
    licenceNumber: `DL-10000${id}`,
    joinedAt: '2025-10-01T00:00:00Z',
    currentScore: 70,
    riskLevel: 'Medium',
    isActive: true,
    ...overrides,
  };
}

function page(items: DriverDto[], overrides: Partial<PagedResult<DriverDto>> = {}) {
  return {
    items,
    page: 1,
    pageSize: 10,
    totalCount: items.length,
    totalPages: items.length ? 1 : 0,
    hasNextPage: false,
    hasPreviousPage: false,
    ...overrides,
  };
}

describe('Drivers page', () => {
  let harness: RouterTestingHarness;
  let router: Router;
  let http: HttpTestingController;

  const element = () => harness.routeNativeElement as HTMLElement;
  const rows = () => Array.from(element().querySelectorAll('tbody tr'));
  const pending = (): TestRequest => http.expectOne((r) => r.url === '/api/drivers');
  const params = (req: TestRequest) =>
    Object.fromEntries(req.request.params.keys().map((k) => [k, req.request.params.get(k)]));

  async function open(url: string): Promise<TestRequest> {
    await harness.navigateByUrl(url);
    harness.detectChanges();
    return pending();
  }

  async function answer(req: TestRequest, body: object): Promise<void> {
    req.flush(body);
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  /** Clicks an element and returns the request the new URL sends. */
  async function clickAndCatch(target: HTMLElement): Promise<TestRequest> {
    target.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    return pending();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'drivers', component: Drivers },
            { path: 'drivers/:id', component: ScorecardStub },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for the first page with the riskiest drivers first', async () => {
    const req = await open('/drivers');
    expect(params(req)).toEqual({
      sortBy: 'score',
      sortDirection: 'asc',
      page: '1',
      pageSize: '10',
    });
    await answer(req, page([]));
  });

  it('shows a loading placeholder, then one row per driver', async () => {
    const req = await open('/drivers');
    expect(element().querySelector('app-skeleton')).not.toBeNull();

    await answer(
      req,
      page([
        driver(3, { fullName: 'Omar Khalil', currentScore: 41.25, riskLevel: 'High' }),
        driver(4, {
          fullName: 'Hala Saleh',
          currentScore: null,
          riskLevel: 'No data',
          isActive: false,
        }),
      ]),
    );

    expect(element().querySelector('app-skeleton')).toBeNull();
    expect(rows()).toHaveLength(2);
    const [omar, hala] = rows();
    expect(omar.textContent).toContain('Omar Khalil');
    expect(omar.textContent).toContain('41.3');
    expect(omar.textContent).toContain('High');
    expect(omar.textContent).toContain('Active');
    expect(hala.textContent).toContain('No data');
    expect(hala.textContent).toContain('Inactive');
    expect(hala.classList).toContain('inactive');
    expect(element().textContent).toContain('Showing 1–2 of 2 drivers');
  });

  it('links each driver to their scorecard', async () => {
    await answer(await open('/drivers'), page([driver(7, { fullName: 'Lina Haddad' })]));

    const link = element().querySelector<HTMLAnchorElement>('a.driver-name')!;
    expect(link.getAttribute('href')).toBe('/drivers/7');
    expect(element().querySelector('a.open')!.getAttribute('aria-label')).toBe(
      'Open the scorecard of Lina Haddad',
    );
  });

  it('reads the search, filter, sort and page from the URL', async () => {
    const req = await open('/drivers?search=omar&risk=High&sort=name&dir=desc&page=2');
    expect(params(req)).toEqual({
      search: 'omar',
      riskLevel: 'High',
      sortBy: 'name',
      sortDirection: 'desc',
      page: '2',
      pageSize: '10',
    });
    await answer(req, page([]));
  });

  it('falls back to the defaults for values that are not valid', async () => {
    const req = await open('/drivers?risk=Unknown&sort=salary&dir=up&page=-3');
    expect(params(req)).toEqual({
      sortBy: 'score',
      sortDirection: 'asc',
      page: '1',
      pageSize: '10',
    });
    await answer(req, page([]));
  });

  it('filters by risk level from the tabs and starts again at page 1', async () => {
    await answer(await open('/drivers?page=3'), page([driver(1)], { page: 3, totalPages: 3 }));

    const tab = Array.from(
      element().querySelectorAll<HTMLButtonElement>('app-filter-tabs button'),
    ).find((b) => b.textContent?.includes('No data'))!;
    const req = await clickAndCatch(tab);

    expect(router.url).toBe('/drivers?risk=NoData');
    expect(params(req)['riskLevel']).toBe('NoData');
    expect(params(req)['page']).toBe('1');
    await answer(req, page([]));
  });

  it('sorts from the column headers and flips the order on a second click', async () => {
    await answer(await open('/drivers'), page([driver(1)]));
    const header = (name: string) =>
      Array.from(element().querySelectorAll<HTMLButtonElement>('th button.sort')).find((b) =>
        b.textContent?.includes(name),
      )!;
    expect(header('Score').closest('th')!.getAttribute('aria-sort')).toBe('ascending');

    let req = await clickAndCatch(header('Score'));
    expect(router.url).toBe('/drivers?dir=desc');
    expect(params(req)['sortDirection']).toBe('desc');
    await answer(req, page([driver(1)]));
    expect(header('Score').closest('th')!.getAttribute('aria-sort')).toBe('descending');

    req = await clickAndCatch(header('Driver'));
    expect(router.url).toBe('/drivers?sort=name');
    expect(params(req)['sortBy']).toBe('name');
    expect(params(req)['sortDirection']).toBe('asc');
    await answer(req, page([driver(1)]));
    expect(header('Driver').closest('th')!.getAttribute('aria-sort')).toBe('ascending');
    expect(header('Score').closest('th')!.getAttribute('aria-sort')).toBe('none');
  });

  it('moves between pages with the pager and keeps the filter', async () => {
    const drivers = Array.from({ length: 10 }, (_, i) => driver(i + 1));
    await answer(
      await open('/drivers?risk=High'),
      page(drivers, { totalCount: 25, totalPages: 3, hasNextPage: true }),
    );

    const req = await clickAndCatch(
      element().querySelector<HTMLButtonElement>('button[aria-label="Page 2"]')!,
    );
    expect(router.url).toBe('/drivers?risk=High&page=2');
    expect(params(req)['page']).toBe('2');
    expect(params(req)['riskLevel']).toBe('High');
    await answer(req, page(drivers, { page: 2, totalCount: 25, totalPages: 3 }));
  });

  it('searches by name, e-mail or licence and starts again at page 1', async () => {
    await answer(await open('/drivers?page=2'), page([driver(1)], { page: 2, totalPages: 2 }));

    const input = element().querySelector<HTMLInputElement>('app-search-box input')!;
    input.value = ' DL-100003 ';
    input.dispatchEvent(new Event('input'));
    // Enter searches at once, without waiting for typing to pause.
    element().querySelector('app-search-box form')!.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
    harness.detectChanges();

    const req = pending();
    expect(router.url).toBe('/drivers?search=DL-100003');
    expect(params(req)['search']).toBe('DL-100003');
    expect(params(req)['page']).toBe('1');
    await answer(req, page([driver(3)]));
    expect(input.value).toBe('DL-100003'); // the box shows the search the URL holds
  });

  it('says when no driver matches and clears the filters', async () => {
    await answer(await open('/drivers?search=zzz&risk=Low'), page([]));

    expect(element().textContent).toContain('No drivers match');
    const clear = Array.from(element().querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Clear filters'),
    )!;
    const req = await clickAndCatch(clear);
    expect(router.url).toBe('/drivers');
    expect(params(req)['search']).toBeUndefined();
    expect(params(req)['riskLevel']).toBeUndefined();
    await answer(req, page([driver(1)]));
    expect(rows()).toHaveLength(1);
  });

  it('shows the API error and tries again', async () => {
    const req = await open('/drivers');
    req.flush(
      { title: 'Server error', detail: 'The database is not reachable.' },
      { status: 500, statusText: 'Server Error' },
    );
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(element().textContent).toContain('Drivers could not be loaded');
    expect(element().textContent).toContain('The database is not reachable.');
    expect(element().querySelector('app-pagination')).toBeNull();

    const retry = Array.from(element().querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Try again'),
    )!;
    const again = await clickAndCatch(retry);
    await answer(again, page([driver(1)]));
    expect(rows()).toHaveLength(1);
  });
});
