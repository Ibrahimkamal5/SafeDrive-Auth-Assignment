import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { DrivingEventDto } from '../../models/driving-event.models';
import { TripDetailsDto } from '../../models/trip.models';
import { Auth } from '../../services/auth';
import { TripsApi } from '../../services/trips';
import { TripDetails } from './trip-details';

@Component({ template: 'list' })
class ListStub {}

function tripEvent(id: number, overrides: Partial<DrivingEventDto> = {}): DrivingEventDto {
  return {
    id,
    tripId: 41,
    driverId: 4,
    type: 'Speeding',
    severity: 'High',
    speedKmh: 132.5,
    latitude: 31.95 + id / 1000,
    longitude: 35.91 + id / 1000,
    occurredAt: '2026-12-06T10:05:00Z',
    reviewStatus: 'New',
    disputeReason: null,
    disputedAt: null,
    reviewNote: null,
    reviewedById: null,
    reviewedByName: null,
    reviewedAt: null,
    ...overrides,
  };
}

function details(overrides: Partial<TripDetailsDto> = {}): TripDetailsDto {
  return {
    id: 41,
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
    events: [
      tripEvent(53, {
        reviewStatus: 'Dismissed',
        reviewedByName: 'Anas Alnajjar',
      }),
      tripEvent(54, { type: 'HarshBraking', severity: 'Medium', speedKmh: 80 }),
      tripEvent(55, { type: 'PhoneUse', severity: 'Low', speedKmh: 50 }),
    ],
    ...overrides,
  };
}

describe('Trip details page (FR-14)', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<TripsApi['get']>>;
  const role = signal<string | null>('Driver');

  const element = () => harness.routeNativeElement as HTMLElement;
  const text = () => element().textContent ?? '';
  const rows = () => Array.from(element().querySelectorAll('tbody tr'));

  async function open(url: string): Promise<void> {
    await harness.navigateByUrl(url);
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  beforeEach(async () => {
    get = vi.fn<TripsApi['get']>().mockReturnValue(of(details()));
    role.set('Driver');
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'trips', component: ListStub },
            { path: 'trips/:id', component: TripDetails },
          ],
          withComponentInputBinding(),
        ),
        { provide: TripsApi, useValue: { get } },
        { provide: Auth, useValue: { role } },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  it('loads the trip of the URL and shows its facts', async () => {
    await open('/trips/41');
    expect(get).toHaveBeenCalledWith(41);
    expect(text()).toContain('Trip #41');
    expect(text()).toContain('Ibrahim Kamal · SD-1001');
    expect(text()).toContain('42.57 km');
    expect(text()).toContain('45 min');
    expect(text()).toContain('Completed');
    expect(text()).toContain('2 count in the score');
    expect(element().querySelector('a[href="/trips"]')).not.toBeNull();
  });

  it('lists every event oldest first with its review status, and draws them on the map', async () => {
    await open('/trips/41');
    expect(rows()).toHaveLength(3);
    expect(rows()[0].textContent).toContain('Speeding');
    expect(rows()[0].textContent).toContain('Removed');
    expect(rows()[0].textContent).toContain('by Anas Alnajjar');
    expect(rows()[0].classList).toContain('removed');
    expect(rows()[1].textContent).toContain('Harsh braking');
    expect(element().querySelector('app-trip-map')).not.toBeNull();
  });

  it('highlights an event picked in the list', async () => {
    await open('/trips/41');
    rows()[1].querySelector<HTMLButtonElement>('button')!.click();
    harness.detectChanges();
    expect(rows()[1].classList).toContain('selected');
    expect(rows()[1].querySelector('button')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows a clean trip without a map', async () => {
    get.mockReturnValue(of(details({ events: [], eventCount: 0, score: 100 })));
    await open('/trips/41');
    expect(text()).toContain('No driving events');
    expect(element().querySelector('app-trip-map')).toBeNull();
  });

  it('says "Trip not found" for another driver\'s trip (404)', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    await open('/trips/2');
    expect(text()).toContain('This trip does not exist');
    expect(text()).toContain('You can only open your own trips.');
  });

  it('does not call the API for an id that is not a number', async () => {
    await open('/trips/abc');
    expect(get).not.toHaveBeenCalled();
    expect(text()).toContain('Trip not found');
  });

  it('shows other errors with Try again', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    await open('/trips/41');
    expect(text()).toContain('The trip could not be loaded');

    get.mockReturnValue(of(details()));
    element().querySelector<HTMLButtonElement>('app-empty-state button')!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(text()).toContain('Trip #41');
  });
});
