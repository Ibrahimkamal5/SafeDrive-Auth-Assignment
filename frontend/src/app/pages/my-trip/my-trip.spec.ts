import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { TripDto } from '../../models/trip.models';
import { ConfirmService } from '../../services/confirm';
import { ShellData } from '../../services/shell-data';
import { ToastService } from '../../services/toast';
import { TripsApi } from '../../services/trips';
import { VehiclesApi } from '../../services/vehicles';
import { MyTrip } from './my-trip';

function trip(overrides: Partial<TripDto> = {}): TripDto {
  return {
    id: 45,
    driverId: 4,
    driverName: 'Ibrahim Kamal',
    vehicleId: 2,
    plateNumber: 'SD-1002',
    startedAt: new Date(Date.now() - 65 * 60_000).toISOString(),
    endedAt: null,
    distanceKm: null,
    score: null,
    status: 'InProgress',
    eventCount: 3,
    ...overrides,
  };
}

const vehicles = {
  items: [
    {
      id: 1,
      plateNumber: 'SD-1001',
      model: 'Toyota Hiace',
      type: 'Van',
      year: 2022,
      photoUrl: null,
    },
    {
      id: 2,
      plateNumber: 'SD-1002',
      model: 'Isuzu NPR',
      type: 'Truck',
      year: 2021,
      photoUrl: null,
    },
  ],
  page: 1,
  pageSize: 100,
  totalCount: 2,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

describe('My trip page (FR-10, FR-12)', () => {
  let fixture: ComponentFixture<MyTrip>;
  let api: {
    current: ReturnType<typeof vi.fn<TripsApi['current']>>;
    start: ReturnType<typeof vi.fn<TripsApi['start']>>;
    end: ReturnType<typeof vi.fn<TripsApi['end']>>;
  };
  let confirm: { ask: ReturnType<typeof vi.fn<ConfirmService['ask']>> };
  let toast: {
    success: ReturnType<typeof vi.fn<ToastService['success']>>;
    info: ReturnType<typeof vi.fn<ToastService['info']>>;
  };
  let shell: { loadTrip: ReturnType<typeof vi.fn<ShellData['loadTrip']>> };

  const element = () => fixture.nativeElement as HTMLElement;
  const text = () => element().textContent ?? '';

  async function render(current: TripDto | null): Promise<void> {
    api.current.mockReturnValue(of(current));
    fixture = TestBed.createComponent(MyTrip);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function submit(): void {
    element().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    api = {
      current: vi.fn<TripsApi['current']>(),
      start: vi.fn<TripsApi['start']>(),
      end: vi.fn<TripsApi['end']>(),
    };
    confirm = { ask: vi.fn<ConfirmService['ask']>().mockResolvedValue(true) };
    toast = { success: vi.fn<ToastService['success']>(), info: vi.fn<ToastService['info']>() };
    shell = { loadTrip: vi.fn<ShellData['loadTrip']>() };

    TestBed.configureTestingModule({
      imports: [MyTrip],
      providers: [
        provideRouter([]),
        { provide: TripsApi, useValue: api },
        { provide: VehiclesApi, useValue: { list: () => of(vehicles) } },
        { provide: ShellData, useValue: shell },
        { provide: ConfirmService, useValue: confirm },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  describe('without a trip in progress', () => {
    beforeEach(() => render(null));

    it('offers the vehicles to start a trip in', () => {
      expect(text()).toContain('Start a trip');
      const options = Array.from(element().querySelectorAll('#vehicle option')).map((o) =>
        o.textContent?.trim(),
      );
      expect(options).toEqual([
        'Choose a vehicle',
        'SD-1001 · Toyota Hiace (Van)',
        'SD-1002 · Isuzu NPR (Truck)',
      ]);
    });

    it('asks for a vehicle before calling the API', () => {
      submit();
      expect(api.start).not.toHaveBeenCalled();
      expect(text()).toContain('Choose the vehicle you are driving.');
    });

    it('starts the trip in the chosen vehicle and refreshes the shell', async () => {
      api.start.mockReturnValue(of(trip({ eventCount: 0 })));
      const select = element().querySelector<HTMLSelectElement>('#vehicle')!;
      select.selectedIndex = 2;
      select.dispatchEvent(new Event('change'));
      submit();
      await settle();

      expect(api.start).toHaveBeenCalledWith(2);
      expect(shell.loadTrip).toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith('Trip started in SD-1002. Drive safely!');
      expect(text()).toContain('Trip #45');
      expect(text()).toContain('In progress');
    });

    it('shows the trip already in progress when the API answers 409', async () => {
      api.start.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { detail: 'You already have a trip in progress.' },
            }),
        ),
      );
      api.current.mockReturnValue(of(trip()));
      const select = element().querySelector<HTMLSelectElement>('#vehicle')!;
      select.selectedIndex = 1;
      select.dispatchEvent(new Event('change'));
      submit();
      await settle();

      expect(toast.info).toHaveBeenCalledWith('You already have a trip in progress.');
      expect(text()).toContain('Trip #45');
    });
  });

  describe('with a trip in progress', () => {
    beforeEach(() => render(trip()));

    const distanceInput = () => element().querySelector<HTMLInputElement>('#distance')!;
    function typeDistance(value: string): void {
      distanceInput().value = value;
      distanceInput().dispatchEvent(new Event('input'));
    }

    it('shows the vehicle, the time on the road and the events so far', () => {
      expect(text()).toContain('SD-1002');
      expect(text()).toContain('1 h 05 min');
      expect(element().querySelector('.events')?.textContent).toBe('3');
      expect(element().querySelector('a[href="/trips/45"]')).not.toBeNull();
    });

    it('checks the distance before asking to end the trip', () => {
      submit();
      expect(text()).toContain('Enter the distance you drove.');
      typeDistance('12000');
      fixture.detectChanges();
      expect(text()).toContain('The distance must be between 0 and 10,000 km.');
      expect(confirm.ask).not.toHaveBeenCalled();
    });

    it('ends the trip after the confirmation and shows the score', async () => {
      api.end.mockReturnValue(
        of(
          trip({
            status: 'Completed',
            endedAt: new Date().toISOString(),
            distanceKm: 18.46,
            score: 70,
          }),
        ),
      );
      typeDistance('18.456');
      submit();
      await settle();

      expect(confirm.ask).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'End trip #45?', confirmLabel: 'End trip' }),
      );
      expect(api.end).toHaveBeenCalledWith(45, { distanceKm: 18.456 });
      expect(shell.loadTrip).toHaveBeenCalled();
      expect(text()).toContain('Trip #45 ended');
      expect(text()).toContain('18.46 km');
      expect(element().querySelector('app-gauge')).not.toBeNull();
    });

    it('does nothing when the confirmation is cancelled', async () => {
      confirm.ask.mockResolvedValue(false);
      typeDistance('5');
      submit();
      await settle();
      expect(api.end).not.toHaveBeenCalled();
      expect(text()).toContain('End the trip');
    });

    it('shows the API error and keeps the trip open', async () => {
      api.end.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { detail: 'Only a trip that is in progress can be ended.' },
            }),
        ),
      );
      typeDistance('5');
      submit();
      await settle();
      expect(element().querySelector('[role="alert"]')?.textContent).toContain(
        'Only a trip that is in progress can be ended.',
      );
      expect(text()).toContain('End the trip');
    });
  });

  it('offers to try again when the trip cannot be loaded', async () => {
    api.current.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    fixture = TestBed.createComponent(MyTrip);
    fixture.detectChanges();
    await settle();
    expect(text()).toContain('Your trip could not be loaded');

    api.current.mockReturnValue(of(null));
    element().querySelector<HTMLButtonElement>('app-empty-state button')!.click();
    await settle();
    expect(text()).toContain('Start a trip');
  });
});
