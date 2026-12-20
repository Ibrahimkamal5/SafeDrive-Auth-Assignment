import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule, NgForm, NgModel } from '@angular/forms';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { FilterTab, FilterTabs } from '../../components/ui/filter-tabs/filter-tabs';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Pagination } from '../../components/ui/pagination/pagination';
import { Panel } from '../../components/ui/panel/panel';
import { SearchBox } from '../../components/ui/search-box/search-box';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { environment } from '../../../environments/environment';
import { apiErrorMessage, apiUrl } from '../../helpers/api-error';
import { PagedResult } from '../../models/api.models';
import { SaveVehicleDto, VehicleDto, VehicleQuery, VehicleType } from '../../models/vehicle.models';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toast';
import { VehiclesApi } from '../../services/vehicles';

const PAGE_SIZE = 10;

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; result: PagedResult<VehicleDto> }
  | { status: 'error'; message: string };

type SortBy = 'plateNumber' | 'model' | 'year';

const TYPE_TABS: readonly FilterTab[] = [
  { value: '', label: 'All' },
  { value: 'Van', label: 'Van' },
  { value: 'Truck', label: 'Truck' },
  { value: 'Car', label: 'Car' },
];

@Component({
  selector: 'app-vehicles',
  imports: [
    FormsModule,
    EmptyState,
    FilterTabs,
    Icon,
    PageHeader,
    Pagination,
    Panel,
    SearchBox,
    Skeleton,
  ],
  templateUrl: './vehicles.html',
  styleUrl: './vehicles.css',
  host: { '(document:keydown.escape)': 'closeEditor()' },
})
export class Vehicles {
  private readonly api = inject(VehiclesApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  readonly search = input<string>();
  readonly type = input<string>();
  readonly sort = input<string>();
  readonly dir = input<string>();
  readonly page = input<string>();

  protected readonly typeTabs = TYPE_TABS;
  protected readonly searchText = computed(() => (this.search() ?? '').trim());

  protected readonly typeFilter = computed<VehicleType | ''>(() => {
    const value = this.type();
    return value === 'Van' || value === 'Truck' || value === 'Car' ? value : '';
  });

  protected readonly sortBy = computed<SortBy>(() =>
    this.sort() === 'plateNumber' || this.sort() === 'year' ? (this.sort() as SortBy) : 'model',
  );

  protected readonly sortDirection = computed<'asc' | 'desc'>(() =>
    this.dir() === 'desc' ? 'desc' : 'asc',
  );

  protected readonly pageNumber = computed(() => {
    const value = Number.parseInt(this.page() ?? '', 10);
    return Number.isFinite(value) && value > 1 ? value : 1;
  });

  protected readonly hasFilters = computed(() => !!this.searchText() || !!this.typeFilter());

  private readonly query = computed<VehicleQuery>(() => ({
    search: this.searchText(),
    type: this.typeFilter() || undefined,
    sortBy: this.sortBy(),
    sortDirection: this.sortDirection(),
    page: this.pageNumber(),
    pageSize: PAGE_SIZE,
  }));

  private readonly reloads = signal(0);

  protected readonly state = toSignal(
    toObservable(computed(() => ({ query: this.query(), reload: this.reloads() }))).pipe(
      switchMap(({ query }) =>
        this.api.list(query).pipe(
          map((result): LoadState => ({ status: 'ready', result })),
          catchError((error: unknown) =>
            of<LoadState>({ status: 'error', message: apiErrorMessage(error) }),
          ),
          startWith<LoadState>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState },
  );

  /** The last page received: kept on screen (dimmed) while the next one loads, so the table does not flicker. */
  protected readonly result = linkedSignal<LoadState, PagedResult<VehicleDto> | null>({
    source: this.state,
    computation: (state, previous) => {
      if (state.status === 'ready') {
        return state.result;
      }
      return state.status === 'loading' ? (previous?.value ?? null) : null;
    },
  });

  protected readonly loading = computed(() => this.state().status === 'loading');
  protected readonly error = computed(() => {
    const state = this.state();
    return state.status === 'error' ? state.message : null;
  });

  protected readonly editorOpen = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly actionError = signal('');
  protected readonly selectedFile = signal<File | null>(null);

  protected form: SaveVehicleDto = this.emptyForm();

  /** Photo paths from the API are relative ("/uploads/..."); the API base URL makes them work outside the dev proxy. */
  protected photoSrc(vehicle: VehicleDto): string | null {
    return apiUrl(environment.apiBaseUrl, vehicle.photoUrl);
  }

  private emptyForm(): SaveVehicleDto {
    return { plateNumber: '', model: '', type: 'Van', year: new Date().getFullYear() };
  }

  protected onSearch(text: string): void {
    this.navigate({ search: text || null, page: null }, true);
  }

  protected onTypeChange(value: string): void {
    this.navigate({ type: value || null, page: null });
  }

  protected sortOn(column: SortBy): void {
    const direction = column === this.sortBy() && this.sortDirection() === 'asc' ? 'desc' : 'asc';
    this.navigate({
      sort: column === 'model' ? null : column,
      dir: direction === 'asc' ? null : direction,
      page: null,
    });
  }

  protected ariaSort(column: SortBy): 'ascending' | 'descending' | 'none' {
    if (column !== this.sortBy()) return 'none';
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  protected onPageChange(page: number): void {
    this.navigate({ page: page > 1 ? String(page) : null });
  }

  protected clearFilters(): void {
    this.navigate({ search: null, type: null, page: null });
  }

  protected retry(): void {
    this.reloads.update((value) => value + 1);
  }

  protected openCreate(): void {
    this.form = this.emptyForm();
    this.editingId.set(null);
    this.selectedFile.set(null);
    this.actionError.set('');
    this.editorOpen.set(true);
  }

  protected openEdit(vehicle: VehicleDto): void {
    this.form = {
      plateNumber: vehicle.plateNumber,
      model: vehicle.model,
      type: vehicle.type,
      year: vehicle.year,
    };
    this.editingId.set(vehicle.id);
    this.selectedFile.set(null);
    this.actionError.set('');
    this.editorOpen.set(true);
  }

  protected closeEditor(): void {
    if (!this.saving()) {
      this.editorOpen.set(false);
      this.actionError.set('');
    }
  }

  protected onFileChange(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    const file = inputElement.files?.[0] ?? null;

    if (
      file &&
      (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 2 * 1024 * 1024)
    ) {
      this.actionError.set('Choose a JPG, PNG or WEBP image no larger than 2 MB.');
      this.selectedFile.set(null);
      inputElement.value = '';
      return;
    }

    this.actionError.set('');
    this.selectedFile.set(file);
  }

  /**
   * True when a field's error message should show: the field is invalid and the user has left it, or tried to save.
   * Checking touched keeps the messages hidden while the form is still untouched.
   */
  protected showError(field: NgModel, form: NgForm): boolean {
    return !!field.invalid && (!!field.touched || form.submitted);
  }

  /** Saves the vehicle. An invalid form shows every field's message instead of calling the API. */
  protected save(vehicleForm?: NgForm): void {
    if (this.saving()) return;
    if (vehicleForm?.invalid) {
      vehicleForm.control.markAllAsTouched();
      return;
    }

    const request: SaveVehicleDto = {
      plateNumber: this.form.plateNumber.trim(),
      model: this.form.model.trim(),
      type: this.form.type,
      year: Number(this.form.year),
    };

    if (!request.plateNumber || !request.model || request.year < 1980 || request.year > 2100) {
      this.actionError.set('Enter a plate number, model, and a year between 1980 and 2100.');
      return;
    }

    this.saving.set(true);
    this.actionError.set('');

    const id = this.editingId();
    const request$ = id === null ? this.api.create(request) : this.api.update(id, request);

    request$.subscribe({
      next: (vehicle) => {
        const file = this.selectedFile();
        if (!file) {
          this.finishSave(vehicle, id === null ? 'added' : 'updated');
          return;
        }
        this.api.uploadPhoto(vehicle.id, file).subscribe({
          next: (withPhoto) => this.finishSave(withPhoto, id === null ? 'added' : 'updated'),
          error: (error: unknown) => {
            // The vehicle itself is saved: keep the form open in edit mode, so trying again only re-sends
            // the photo instead of creating the vehicle a second time.
            this.saving.set(false);
            this.editingId.set(vehicle.id);
            this.reloads.update((value) => value + 1);
            this.actionError.set(
              `The vehicle was saved, but the photo could not be uploaded: ${apiErrorMessage(error)}`,
            );
          },
        });
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.actionError.set(apiErrorMessage(error));
      },
    });
  }

  protected async deleteVehicle(vehicle: VehicleDto): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: `Delete ${vehicle.plateNumber}?`,
      message: 'The vehicle is removed from the fleet. This cannot be undone.',
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!confirmed) return;

    this.actionError.set('');
    // DELETE answers 204 No Content, so success is the "next" callback (with a null body), not a value check.
    this.api.delete(vehicle.id).subscribe({
      next: () => {
        this.toast.success(`${vehicle.plateNumber} was deleted.`);
        this.reloads.update((value) => value + 1);
      },
      error: (error: unknown) => {
        const status = (error as { status?: number })?.status;
        this.actionError.set(
          status === 409
            ? `${vehicle.plateNumber} cannot be deleted because it has trips. Trips keep their vehicle for history and reports.`
            : apiErrorMessage(error),
        );
      },
    });
  }

  private finishSave(vehicle: VehicleDto, action: 'added' | 'updated'): void {
    this.saving.set(false);
    this.editorOpen.set(false);
    this.toast.success(`${vehicle.plateNumber} was ${action}.`);
    this.reloads.update((value) => value + 1);
  }

  private navigate(params: Record<string, string | null>, replaceUrl = false): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
