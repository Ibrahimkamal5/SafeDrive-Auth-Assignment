import { DatePipe } from '@angular/common';
import { Component, OnInit, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { Avatar } from '../../components/ui/avatar/avatar';
import { Badge } from '../../components/ui/badge/badge';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage, apiFieldErrors } from '../../helpers/api-error';
import { PHONE_PATTERN } from '../../helpers/validators';
import { ROLE_LABELS, UserDto } from '../../models/user.models';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { PHOTO_EXTENSIONS, ProfileApi, photoProblem } from '../../services/profile';
import { ToastService } from '../../services/toast';

type Field = 'fullName' | 'phoneNumber';

/**
 * My profile (FR-05), for every role: the user changes their own name, phone number and photo. E-mail and role are
 * shown but managed by the Admin; drivers also see their licence number and join date.
 *
 * After a change the signed-in user is reloaded (Auth.refreshUser), so the header shows the new name and photo
 * at once.
 */
@Component({
  selector: 'app-profile',
  imports: [
    Avatar,
    Badge,
    DatePipe,
    EmptyState,
    Icon,
    PageHeader,
    Panel,
    ReactiveFormsModule,
    Skeleton,
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile implements OnInit {
  private readonly api = inject(ProfileApi);
  private readonly auth = inject(Auth);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  protected readonly roleLabels = ROLE_LABELS;
  protected readonly accept = PHOTO_EXTENSIONS.join(',');

  protected readonly profile = signal<UserDto | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  /** 'upload' or 'remove' while the photo request runs. */
  protected readonly photoBusy = signal<'upload' | 'remove' | null>(null);
  protected readonly photoError = signal<string | null>(null);

  protected readonly isDriver = computed(() => this.profile()?.role === 'Driver');

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    phoneNumber: ['', [Validators.required, Validators.pattern(PHONE_PATTERN)]],
  });

  /** Loads the page data once Angular has created the component. */
  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.api.get().subscribe({
      next: (user) => this.show(user),
      error: (error: unknown) =>
        this.loadError.set(apiErrorMessage(error, 'Your profile could not be loaded.')),
    });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { fullName, phoneNumber } = this.form.getRawValue();
    this.saving.set(true);
    this.saveError.set(null);
    this.api.update({ fullName: fullName.trim(), phoneNumber: phoneNumber.trim() }).subscribe({
      next: (user) => {
        this.saving.set(false);
        this.show(user);
        this.toast.success('Your details were saved.');
        this.refreshHeader();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.showServerErrors(error);
      },
    });
  }

  /** Puts the form back to the saved values. */
  protected cancel(): void {
    const user = this.profile();
    if (user) {
      this.show(user);
    }
  }

  protected choosePhoto(): void {
    this.fileInput()?.nativeElement.click();
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // choosing the same file again still fires "change"
    if (!file) {
      return;
    }
    const problem = photoProblem(file);
    if (problem) {
      this.photoError.set(problem);
      return;
    }
    this.changePhoto('upload', this.api.uploadPhoto(file), 'Your photo was updated.');
  }

  protected async removePhoto(): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: 'Remove your photo?',
      message: 'Your initials are shown instead.',
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (confirmed) {
      this.changePhoto('remove', this.api.removePhoto(), 'Your photo was removed.');
    }
  }

  protected invalid(name: Field): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected message(name: Field): string {
    const server = this.form.controls[name].errors?.['server'] as string | undefined;
    if (server) {
      return server;
    }
    return name === 'fullName'
      ? 'Enter your full name (3 to 100 characters).'
      : 'Use 7 to 20 digits, optionally starting with +.';
  }

  private changePhoto(kind: 'upload' | 'remove', request: Observable<UserDto>, done: string): void {
    this.photoBusy.set(kind);
    this.photoError.set(null);
    request.subscribe({
      next: (user) => {
        this.photoBusy.set(null);
        this.profile.set(user);
        this.toast.success(done);
        this.refreshHeader();
      },
      error: (error: unknown) => {
        this.photoBusy.set(null);
        this.photoError.set(
          apiErrorMessage(error, 'The photo could not be saved. Please try again.'),
        );
      },
    });
  }

  /** Shows the account and fills the form with its saved values (pristine, so Save stays off). */
  private show(user: UserDto): void {
    this.profile.set(user);
    this.form.reset({ fullName: user.fullName, phoneNumber: user.phoneNumber });
  }

  /** The header reads the signed-in user from Auth: reload it there too. A failure only delays the header. */
  private refreshHeader(): void {
    this.auth.refreshUser().subscribe({ error: () => undefined });
  }

  private showServerErrors(error: unknown): void {
    const fields = apiFieldErrors(error);
    let shown = false;
    for (const [name, text] of Object.entries(fields)) {
      const control = this.form.get(name);
      if (control) {
        control.setErrors({ server: text });
        control.markAsTouched();
        shown = true;
      }
    }
    if (!shown) {
      this.saveError.set(
        apiErrorMessage(error, 'Your details could not be saved. Please try again.'),
      );
    }
  }
}
