import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { PagedResult } from '../../models/api.models';
import { DriverDto } from '../../models/driver.models';
import { TripDto, TripQuery } from '../../models/trip.models';
import { Auth } from '../../services/auth';
import { DriversApi } from '../../services/drivers';
import { TripsApi } from '../../services/trips';
import { VehiclesApi } from '../../services/vehicles';
import { Trips } from './trips';

@Component({ template: 'trip details' })
class DetailsStub {}

function trip(id: number, overrides: Partial<TripDto> = {}): TripDto {
  return {
    id,
    driverId: 4,
    driverName: 'Ibrahim Kamal',
    vehicleId: 1,
    plateNumber: 'SD-1001',
    startedAt: '2026-12-06T10:00:00Z',
    endedAt: '2026-12-06T10:45:00Z',
    distanceKm: 42.57,
    score: 69,
    status: 'Completed',
    eventCount: 3,
    ...overrides,
  };
}

function page(
  items: TripDto[],
  overrides: Partial<PagedResult<TripDto>> = {},
): PagedResult<TripDto> {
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

const empty = {
  items: [],
  page: 1,
  pageSize: 100,
  totalCount: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

describe('Trips page (FR-13)', () => {
  let harness: RouterTestingHarness;
  let list: ReturnType<typeof vi.fn<TripsApi['list']>>;
  let driversList: ReturnType<typeof vi.fn<DriversApi['list']>>;
  const role = signal<string | null>('Driver');

  const element = () => harness.routeNativeElement as HTMLElement;
  const rows = () => Array.from(element().querySelectorAll('tbody tr'));
  const lastQuery = (): TripQuery => list.mock.lastCall![0]!;

  async function open(url: string): Promise<void> {
    await harness.navigateByUrl(url);
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  beforeEach(async () => {
    list = vi.fn<TripsApi['list']>().mockReturnValue(of(page([trip(41)])));
    driversList = vi
      .fn<DriversApi['list']>()
      .mockReturnValue(
        of({ ...empty, items: [{ id: 5, fullName: 'Aya Al-Jayousi' } as DriverDto] }),
      );
    role.set('Driver');

    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'trips', component: Trips },
            { path: 'trips/:id', component: DetailsStub },
          ],
          withComponentInputBinding(),
        ),
        { provide: TripsApi, useValue: { list } },
        {
          provide: VehiclesApi,
          useValue: {
            list: () =>
              of({
                ...empty,
                items: [
                  {
                    id: 2,
                    plateNumber: 'SD-1002',
                    model: 'Isuzu',
                    type: 'Truck',
                    year: 2021,
                    photoUrl: null,
                  },
                ],
              }),
          },
        },
        { provide: DriversApi, useValue: { list: driversList } },
        { provide: Auth, useValue: { role } },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  it('asks for the newest trips first, 10 per page', async () => {
    await open('/trips');
    expect(lastQuery()).toEqual({
      status: undefined,
      driverId: undefined,
      vehicleId: undefined,
      from: undefined,
      to: undefined,
      minScore: undefined,
      maxScore: undefined,
      sortBy: 'startedAt',
      sortDirection: 'desc',
      page: 1,
      pageSize: 10,
    });
  });

  it('shows a driver their trips without a driver column or driver filter', async () => {
    await open('/trips');
    expect(element().querySelector('h1, h2')?.textContent).toContain('My trips');
    expect(rows()).toHaveLength(1);
    const cells = rows()[0].textContent ?? '';
    expect(cells).toContain('#41');
    expect(cells).toContain('SD-1001');
    expect(cells).toContain('45 min');
    expect(cells).toContain('42.57 km');
    expect(cells).toContain('69');
    expect(cells).not.toContain('Ibrahim Kamal');
    expect(element().querySelector('select[aria-label="Driver"]')).toBeNull();
    expect(driversList).not.toHaveBeenCalled();
    expect(element().querySelector('a[href="/trips/41"]')).not.toBeNull();
  });

  it('shows staff the driver of each trip and a driver filter', async () => {
    role.set('SafetyManager');
    await open('/trips');
    expect(rows()[0].textContent).toContain('Ibrahim Kamal');
    const driverOptions = Array.from(
      element().querySelectorAll('select[aria-label="Driver"] option'),
    ).map((o) => o.textContent?.trim());
    expect(driverOptions).toEqual(['All drivers', 'Aya Al-Jayousi']);
  });

  it('reads the filters, sort and page from the URL', async () => {
    role.set('Admin');
    await open(
      '/trips?status=Completed&driverId=5&vehicleId=2&from=2026-12-01&to=2026-12-31&score=high&sort=score&dir=asc&page=2',
    );
    expect(lastQuery()).toEqual({
      status: 'Completed',
      driverId: 5,
      vehicleId: 2,
      from: '2026-12-01',
      to: '2026-12-31',
      minScore: 0,
      maxScore: 59.99,
      sortBy: 'score',
      sortDirection: 'asc',
      page: 2,
      pageSize: 10,
    });
  });

  it('ignores invalid URL values and a driver filter sent by a driver', async () => {
    await open(
      '/trips?status=Cancelled&driverId=5&vehicleId=abc&from=yesterday&score=great&sort=driver&page=-3',
    );
    expect(lastQuery()).toEqual(
      expect.objectContaining({
        status: undefined,
        driverId: undefined,
        vehicleId: undefined,
        from: undefined,
        minScore: undefined,
        sortBy: 'startedAt',
        page: 1,
      }),
    );
  });

  it('opens on the vehicle the top-bar search picked', async () => {
    role.set('SafetyManager');
    await open('/trips?vehicleId=2');
    expect(lastQuery().vehicleId).toBe(2);
    expect(element().querySelector<HTMLSelectElement>('select[aria-label="Vehicle"]')!.value).toBe(
      '2',
    );
  });

  it('does not call the API when From is after To', async () => {
    await open('/trips?from=2026-12-31&to=2026-12-01');
    expect(list).not.toHaveBeenCalled();
    expect(element().textContent).toContain('The From date must be on or before the To date.');
  });

  it('sorts by a column on click, highest first, and flips on a second click', async () => {
    await open('/trips');
    const scoreHeader = () =>
      Array.from(element().querySelectorAll<HTMLButtonElement>('button.sort')).find((b) =>
        b.textContent?.includes('Score'),
      )!;

    scoreHeader().click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(lastQuery()).toEqual(
      expect.objectContaining({ sortBy: 'score', sortDirection: 'desc' }),
    );

    scoreHeader().click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(lastQuery()).toEqual(expect.objectContaining({ sortBy: 'score', sortDirection: 'asc' }));
  });

  it('shows a trip in progress without distance or score', async () => {
    list.mockReturnValue(
      of(page([trip(45, { status: 'InProgress', endedAt: null, distanceKm: null, score: null })])),
    );
    await open('/trips');
    const cells = rows()[0].textContent ?? '';
    expect(cells).toContain('In progress');
    expect(cells).toContain('—');
  });

  it('suggests clearing the filters when nothing matches', async () => {
    list.mockReturnValue(of(page([])));
    await open('/trips?status=InProgress');
    expect(element().textContent).toContain('No trips match');
  });

  it('offers a driver with no trips a link to start one', async () => {
    list.mockReturnValue(of(page([])));
    await open('/trips');
    expect(element().textContent).toContain('No trips yet');
    expect(element().querySelector('a[href="/my-trip"]')).not.toBeNull();
  });

  it('shows the API error with Try again', async () => {
    list.mockReturnValue(throwError(() => new Error('offline')));
    await open('/trips');
    expect(element().textContent).toContain('Trips could not be loaded');

    list.mockReturnValue(of(page([trip(41)])));
    element().querySelector<HTMLButtonElement>('app-empty-state button')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(rows()).toHaveLength(1);
  });
});
