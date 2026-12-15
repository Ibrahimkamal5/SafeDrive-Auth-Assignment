
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { PagedResult } from '../../models/api.models';
import { VehicleDto } from '../../models/vehicle.models';
import { Vehicles } from './vehicles';

function vehicle(id: number, overrides: Partial<VehicleDto> = {}): VehicleDto {
  return {
    id,
    plateNumber: `AB-${1000 + id}`,
    model: `Toyota Hiace ${id}`,
    type: 'Van',
    year: 2022,
    photoUrl: null,
    ...overrides,
  };
}

function page(
  items: VehicleDto[],
  overrides: Partial<PagedResult<VehicleDto>> = {},
): PagedResult<VehicleDto> {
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

describe('Vehicles page', () => {
  let harness: RouterTestingHarness;
  let router: Router;
  let http: HttpTestingController;

  const element = () => harness.routeNativeElement as HTMLElement;
  const rows = () => Array.from(element().querySelectorAll('tbody tr'));

  const pending = (): TestRequest =>
    http.expectOne((request) => request.url === '/api/vehicles');

  const params = (req: TestRequest) =>
    Object.fromEntries(
      req.request.params.keys().map((key) => [key, req.request.params.get(key)]),
    );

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
          [{ path: 'vehicles', component: Vehicles }],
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

  it('asks for the first page sorted by model', async () => {
    const req = await open('/vehicles');

    expect(params(req)).toEqual({
      sortBy: 'model',
      sortDirection: 'asc',
      page: '1',
      pageSize: '10',
    });

    await answer(req, page([]));
  });

  it('shows a loading placeholder, then one row per vehicle', async () => {
    const req = await open('/vehicles');

    expect(element().querySelector('app-skeleton')).not.toBeNull();

    await answer(
      req,
      page([
        vehicle(1, {
          plateNumber: 'AB-1234',
          model: 'Toyota Hiace',
          type: 'Van',
          year: 2022,
        }),
        vehicle(2, {
          plateNumber: 'TR-5678',
          model: 'Volvo FH',
          type: 'Truck',
          year: 2024,
          photoUrl: '/uploads/vehicles/truck.jpg',
        }),
      ]),
    );

    expect(element().querySelector('app-skeleton')).toBeNull();
    expect(rows()).toHaveLength(2);

    expect(rows()[0].textContent).toContain('AB-1234');
    expect(rows()[0].textContent).toContain('Toyota Hiace');
    expect(rows()[0].textContent).toContain('Van');
    expect(rows()[0].textContent).toContain('2022');

    expect(rows()[1].textContent).toContain('TR-5678');
    expect(rows()[1].textContent).toContain('Volvo FH');

    expect(
      element().querySelector('img.vehicle-photo')?.getAttribute('src'),
    ).toBe('/uploads/vehicles/truck.jpg');
  });

  it('reads search, type, sorting and page from the URL', async () => {
    const req = await open(
      '/vehicles?search=toyota&type=Van&sort=year&dir=desc&page=2',
    );

    expect(params(req)).toEqual({
      search: 'toyota',
      type: 'Van',
      sortBy: 'year',
      sortDirection: 'desc',
      page: '2',
      pageSize: '10',
    });

    await answer(req, page([], { page: 2 }));
  });

  it('falls back to defaults for invalid URL values', async () => {
    const req = await open(
      '/vehicles?type=Bus&sort=invalid&dir=up&page=-3',
    );

    expect(params(req)).toEqual({
      sortBy: 'model',
      sortDirection: 'asc',
      page: '1',
      pageSize: '10',
    });

    await answer(req, page([]));
  });

  it('filters by vehicle type and resets to page 1', async () => {
    await answer(
      await open('/vehicles?page=3'),
      page([vehicle(1)], { page: 3, totalPages: 3 }),
    );

    const truckTab = Array.from(
      element().querySelectorAll<HTMLButtonElement>('app-filter-tabs button'),
    ).find((button) => button.textContent?.includes('Truck'))!;

    const req = await clickAndCatch(truckTab);

    expect(router.url).toBe('/vehicles?type=Truck');
    expect(params(req)['type']).toBe('Truck');
    expect(params(req)['page']).toBe('1');

    await answer(req, page([vehicle(2, { type: 'Truck' })]));
  });

  it('sorts by column and reverses the direction on a second click', async () => {
    await answer(await open('/vehicles'), page([vehicle(1)]));

    const header = (name: string) =>
      Array.from(
        element().querySelectorAll<HTMLButtonElement>('th button.sort'),
      ).find((button) => button.textContent?.includes(name))!;

    expect(header('Model').closest('th')?.getAttribute('aria-sort')).toBe(
      'ascending',
    );

    let req = await clickAndCatch(header('Model'));

    expect(router.url).toBe('/vehicles?dir=desc');
    expect(params(req)['sortDirection']).toBe('desc');

    await answer(req, page([vehicle(1)]));

    req = await clickAndCatch(header('Year'));

    expect(router.url).toBe('/vehicles?sort=year');
    expect(params(req)['sortBy']).toBe('year');
    expect(params(req)['sortDirection']).toBe('asc');

    await answer(req, page([vehicle(1)]));

    expect(header('Year').closest('th')?.getAttribute('aria-sort')).toBe(
      'ascending',
    );
  });

  it('moves between pages and keeps the selected type', async () => {
    const vehicles = Array.from({ length: 10 }, (_, index) =>
      vehicle(index + 1),
    );

    await answer(
      await open('/vehicles?type=Van'),
      page(vehicles, {
        totalCount: 25,
        totalPages: 3,
        hasNextPage: true,
      }),
    );

    const req = await clickAndCatch(
      element().querySelector<HTMLButtonElement>(
        'button[aria-label="Page 2"]',
      )!,
    );

    expect(router.url).toBe('/vehicles?type=Van&page=2');
    expect(params(req)['page']).toBe('2');
    expect(params(req)['type']).toBe('Van');

    await answer(req, page(vehicles, { page: 2, totalCount: 25, totalPages: 3 }));
  });

  it('searches by plate number or model and resets to page 1', async () => {
    await answer(
      await open('/vehicles?page=2'),
      page([vehicle(1)], { page: 2, totalPages: 2 }),
    );

    const input = element().querySelector<HTMLInputElement>(
      'app-search-box input',
    )!;

    input.value = ' Toyota ';
    input.dispatchEvent(new Event('input'));

    element()
      .querySelector('app-search-box form')!
      .dispatchEvent(new Event('submit'));

    await harness.fixture.whenStable();
    harness.detectChanges();

    const req = pending();

    expect(router.url).toBe('/vehicles?search=Toyota');
    expect(params(req)['search']).toBe('Toyota');
    expect(params(req)['page']).toBe('1');

    await answer(req, page([vehicle(1)]));
    expect(input.value).toBe('Toyota');
  });

  it('shows an empty state when no vehicles exist', async () => {
    await answer(await open('/vehicles'), page([]));

    expect(element().textContent).toContain('No vehicles yet');
    expect(rows()).toHaveLength(0);
  });

  it('shows when no vehicle matches and clears the filters', async () => {
    await answer(
      await open('/vehicles?search=unknown&type=Car'),
      page([]),
    );

    expect(element().textContent).toContain('No vehicles match');

    const clear = Array.from(
      element().querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent?.includes('Clear filters'))!;

    const req = await clickAndCatch(clear);

    expect(router.url).toBe('/vehicles');
expect(params(req)['search']).toBeUndefined();
expect(params(req)['type']).toBeUndefined();

    await answer(req, page([vehicle(1)]));
    expect(rows()).toHaveLength(1);
  });

  it('shows the API error and retries loading', async () => {
    const req = await open('/vehicles');

    req.flush(
      { title: 'Server error', detail: 'The database is not reachable.' },
      { status: 500, statusText: 'Server Error' },
    );

    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(element().textContent).toContain('Vehicles could not be loaded');
    expect(element().textContent).toContain(
      'The database is not reachable.',
    );

    const retry = Array.from(
      element().querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent?.includes('Try again'))!;

    const again = await clickAndCatch(retry);
    await answer(again, page([vehicle(1)]));

    expect(rows()).toHaveLength(1);
  });

  it('opens the create vehicle form', async () => {
    await answer(await open('/vehicles'), page([]));

    const addButton = Array.from(
      element().querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent?.includes('Add vehicle'))!;

    addButton.click();
    harness.detectChanges();

    expect(element().querySelector('[role="dialog"]')).not.toBeNull();
    expect(element().textContent).toContain('Add vehicle');
    expect(element().querySelector('#plateNumber')).not.toBeNull();
    expect(element().querySelector('#model')).not.toBeNull();
  });

it('opens the edit form with the selected vehicle data', async () => {
  await answer(
    await open('/vehicles'),
    page([
      vehicle(5, {
        plateNumber: 'XY-5555',
        model: 'Mercedes Sprinter',
        type: 'Van',
        year: 2023,
      }),
    ]),
  );

  const editButton = Array.from(
    rows()[0].querySelectorAll<HTMLButtonElement>('button'),
  ).find((button) => button.textContent?.trim() === 'Edit')!;

  editButton.click();

  harness.detectChanges();
  await harness.fixture.whenStable();
  harness.detectChanges();

  expect(element().textContent).toContain('Edit vehicle');

  expect(
    element().querySelector<HTMLInputElement>('#plateNumber')?.value,
  ).toBe('XY-5555');

  expect(
    element().querySelector<HTMLInputElement>('#model')?.value,
  ).toBe('Mercedes Sprinter');

  expect(
    element().querySelector<HTMLInputElement>('#year')?.value,
  ).toBe('2023');
});

  it('rejects an invalid photo file', async () => {
    await answer(await open('/vehicles'), page([]));

    const addButton = Array.from(
      element().querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent?.includes('Add vehicle'))!;

    addButton.click();
    harness.detectChanges();

    const fileInput = element().querySelector<HTMLInputElement>('#photo')!;
    const invalidFile = new File(['content'], 'document.txt', {
      type: 'text/plain',
    });

    Object.defineProperty(fileInput, 'files', {
      value: [invalidFile],
      configurable: true,
    });

    fileInput.dispatchEvent(new Event('change'));
    harness.detectChanges();

    expect(element().textContent).toContain(
      'Choose a JPG, PNG or WEBP image no larger than 2 MB.',
    );
  });
});
