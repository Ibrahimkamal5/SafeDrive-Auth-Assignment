import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { interval } from 'rxjs';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Gauge } from '../../components/ui/gauge/gauge';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import { formatDuration } from '../../helpers/duration';
import { MAX_TRIP_DISTANCE_KM, TripDto } from '../../models/trip.models';
import { VehicleDto } from '../../models/vehicle.models';
import { ConfirmService } from '../../services/confirm';
import { ShellData } from '../../services/shell-data';
import { ToastService } from '../../services/toast';
import { TripsApi } from '../../services/trips';
import { VehiclesApi } from '../../services/vehicles';

/** How often the page refreshes the trip in progress (event count) and the elapsed time. */
export const TRIP_REFRESH_MS = 30_000;

/**
 * The page the driver opens when the trip is loading, has nothing in progress, is in progress or has just ended.
 * - none: pick a vehicle and start a trip (FR-10).
 * - inProgress: the trip so far, and the distance form that ends it (FR-12).
 * - ended: the score of the trip that just ended (FR-15).
 */
type View =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'none' }
  | { kind: 'inProgress'; trip: TripDto }
  | { kind: 'ended'; trip: TripDto };

/**
 * My trip (Driver; FR-10, FR-12, FR-15). Shows the driver's trip in progress, if any, from
 * `GET /api/trips/current`. Without one the driver picks a vehicle and starts a trip; with one the page shows the
 * vehicle, start time, time on the road and events so far (refreshed every 30 seconds), and the driver ends the
 * trip with the distance driven. The answer carries the trip score, shown at once.
 *
 * The app shell's "Current trip" card is refreshed after a start or an end (`ShellData.loadTrip()`).
 */
@Component({
  selector: 'app-my-trip',
  imports: [
    DatePipe,
    DecimalPipe,
    EmptyState,
    Gauge,
    Icon,
    PageHeader,
    Panel,
    ReactiveFormsModule,
    RouterLink,
    Skeleton,
  ],
  templateUrl: './my-trip.html',
  styleUrl: './my-trip.css',
})
export class MyTrip implements OnInit {
  private readonly trips = inject(TripsApi);
  private readonly vehiclesApi = inject(VehiclesApi);
  private readonly shell = inject(ShellData);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly view = signal<View>({ kind: 'loading' });
  protected readonly maxDistance = MAX_TRIP_DISTANCE_KM;

  protected readonly vehicles = signal<VehicleDto[]>([]);
  protected readonly vehiclesError = signal('');

  /** The vehicle to start the trip in. */
  protected readonly vehicleId = new FormControl<number | null>(null, Validators.required);
  /** Kilometres driven, entered when the trip ends: 0 - 10000, as the API checks. */
  protected readonly distance = new FormControl<number | null>(null, [
    Validators.required,
    Validators.min(0),
    Validators.max(MAX_TRIP_DISTANCE_KM),
  ]);

  /** Each form has a group, so (ngSubmit) fires and the browser does not post the page. */
  protected readonly startForm = new FormGroup({ vehicleId: this.vehicleId });
  protected readonly endForm = new FormGroup({ distance: this.distance });

  protected readonly submitting = signal(false);
  /** Error from the API for the last start or end, shown above the button. */
  protected readonly actionError = signal('');

  /** Ticks every 30 seconds so the time on the road stays current. */
  private readonly now = signal(Date.now());

  protected readonly elapsed = computed(() => {
    const view = this.view();
    if (view.kind === 'inProgress') {
      return formatDuration(view.trip.startedAt, null, this.now());
    }
    return view.kind === 'ended' ? formatDuration(view.trip.startedAt, view.trip.endedAt) : '';
  });

  ngOnInit(): void {
    this.loadCurrent();
    this.loadVehicles();

    interval(TRIP_REFRESH_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.now.set(Date.now());
        if (this.view().kind === 'inProgress') {
          this.loadCurrent(true);
        }
      });
  }

  /** Reads the trip in progress. `quiet` keeps the page as it is while it loads (the 30-second refresh). */
  protected loadCurrent(quiet = false): void {
    if (!quiet) {
      this.view.set({ kind: 'loading' });
    }
    this.trips.current().subscribe({
      next: (trip) => {
        this.now.set(Date.now());
        if (trip) {
          this.view.set({ kind: 'inProgress', trip });
        } else if (this.view().kind !== 'ended') {
          // A trip ended on another device: offer a new one. A trip just ended here keeps its result.
          this.view.set({ kind: 'none' });
        }
      },
      error: (error: unknown) => {
        if (!quiet) {
          this.view.set({ kind: 'error', message: apiErrorMessage(error) });
        }
      },
    });
  }

  private loadVehicles(): void {
    this.vehiclesApi.list({ pageSize: 100, sortBy: 'plateNumber' }).subscribe({
      next: (page) => this.vehicles.set(page.items),
      error: (error: unknown) => this.vehiclesError.set(apiErrorMessage(error)),
    });
  }

  /** Starts a trip in the chosen vehicle (FR-10). */
  protected start(): void {
    if (this.submitting()) {
      return;
    }
    if (this.vehicleId.invalid) {
      this.vehicleId.markAsTouched();
      return;
    }

    this.submitting.set(true);
    this.actionError.set('');
    this.trips.start(this.vehicleId.value!).subscribe({
      next: (trip) => {
        this.submitting.set(false);
        this.now.set(Date.now());
        this.view.set({ kind: 'inProgress', trip });
        this.shell.loadTrip();
        this.toast.success(`Trip started in ${trip.plateNumber}. Drive safely!`);
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        if (error instanceof HttpErrorResponse && error.status === 409) {
          // A trip was started meanwhile (another tab or the simulator): show that one.
          this.toast.info(apiErrorMessage(error));
          this.loadCurrent();
          return;
        }
        this.actionError.set(apiErrorMessage(error));
      },
    });
  }

  /** Ends the trip with the distance driven, after a confirmation (FR-12); the answer has the score (FR-15). */
  protected async end(trip: TripDto): Promise<void> {
    if (this.submitting()) {
      return;
    }
    if (this.distance.invalid) {
      this.distance.markAsTouched();
      return;
    }

    const distanceKm = this.distance.value!;
    const confirmed = await this.confirm.ask({
      title: `End trip #${trip.id}?`,
      message: `${trip.plateNumber}, ${distanceKm} km. The trip is scored now and cannot be continued.`,
      confirmLabel: 'End trip',
    });
    if (!confirmed) {
      return;
    }

    this.submitting.set(true);
    this.actionError.set('');
    this.trips.end(trip.id, { distanceKm }).subscribe({
      next: (ended) => {
        this.submitting.set(false);
        this.view.set({ kind: 'ended', trip: ended });
        this.distance.reset();
        this.shell.loadTrip();
        this.toast.success(`Trip #${ended.id} ended. Score: ${ended.score}.`);
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.actionError.set(apiErrorMessage(error));
      },
    });
  }

  /** After a trip ended: back to the start form. */
  protected newTrip(): void {
    this.vehicleId.reset();
    this.actionError.set('');
    this.view.set({ kind: 'none' });
  }

  protected showError(control: FormControl): boolean {
    return control.invalid && control.touched;
  }
}
