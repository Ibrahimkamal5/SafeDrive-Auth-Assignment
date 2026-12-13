import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icon } from '../../../components/ui/icon/icon';
import { PageHeader } from '../../../components/ui/page-header/page-header';
import { Panel } from '../../../components/ui/panel/panel';
import { apiErrorMessage, apiFieldErrors } from '../../../helpers/api-error';
import {
  PASSWORD_PATTERN,
  PASSWORD_RULE_TEXT,
  PHONE_PATTERN,
  generateTemporaryPassword,
} from '../../../helpers/validators';
import { CreateUserRequest, ROLES, ROLE_LABELS, Role } from '../../../models/user.models';
import { ToastService } from '../../../services/toast';
import { UsersApi } from '../../../services/users';

type Field =
  | 'fullName'
  | 'email'
  | 'phoneNumber'
  | 'role'
  | 'temporaryPassword'
  | 'licenceNumber'
  | 'joinedAt';

/** Today as yyyy-MM-dd in local time: the latest join date the form accepts. */
function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * New account (FR-01): the Admin enters the user's details and a temporary password, which the user must change
 * at first sign-in. Licence number and join date are asked for drivers only.
 *
 * The form checks the same rules as the API before sending. Whatever the API still rejects (an e-mail or licence
 * number already used, for example) is shown under the field it belongs to.
 */
@Component({
  selector: 'app-new-user',
  imports: [Icon, PageHeader, Panel, ReactiveFormsModule, RouterLink],
  templateUrl: './new-user.html',
  styleUrl: './new-user.css',
})
export class NewUser {
  private readonly api = inject(UsersApi);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly roles = ROLES;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly passwordRule = PASSWORD_RULE_TEXT;
  protected readonly maxJoinDate = today();

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
    phoneNumber: ['', [Validators.required, Validators.pattern(PHONE_PATTERN)]],
    role: ['Driver' as Role, [Validators.required]],
    temporaryPassword: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
    licenceNumber: ['', [Validators.maxLength(50)]],
    joinedAt: [''],
  });

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);
  protected readonly isDriver = signal(true);

  constructor() {
    // Licence number and join date belong to drivers: for other roles they are disabled, so they are not sent.
    this.form.controls.role.valueChanges.pipe(takeUntilDestroyed()).subscribe((role) => {
      const driver = role === 'Driver';
      this.isDriver.set(driver);
      for (const control of [this.form.controls.licenceNumber, this.form.controls.joinedAt]) {
        if (driver) {
          control.enable({ emitEvent: false });
        } else {
          control.disable({ emitEvent: false });
        }
      }
    });
  }

  protected generatePassword(): void {
    this.form.controls.temporaryPassword.setValue(generateTemporaryPassword());
    this.form.controls.temporaryPassword.markAsDirty();
    this.showPassword.set(true);
  }

  protected submit(): void {
    if (this.form.controls.joinedAt.value > this.maxJoinDate) {
      this.form.controls.joinedAt.setErrors({ future: true });
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const request: CreateUserRequest = {
      fullName: value.fullName.trim(),
      email: value.email.trim(),
      phoneNumber: value.phoneNumber.trim(),
      role: value.role,
      temporaryPassword: value.temporaryPassword,
    };
    if (value.role === 'Driver') {
      if (value.licenceNumber.trim()) {
        request.licenceNumber = value.licenceNumber.trim();
      }
      if (value.joinedAt) {
        request.joinedAt = value.joinedAt;
      }
    }

    this.submitting.set(true);
    this.error.set(null);
    this.api.create(request).subscribe({
      next: (user) => {
        this.submitting.set(false);
        this.toast.success(
          `Account created for ${user.fullName}. They change the temporary password at first sign-in.`,
        );
        void this.router.navigate(['/users'], { queryParams: { search: user.email } });
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.showServerErrors(err);
      },
    });
  }

  protected invalid(name: Field): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  /** The message under a field: the API's own words when it rejected the value, otherwise the form's rule. */
  protected message(name: Field): string {
    const errors = this.form.controls[name].errors ?? {};
    if (errors['server']) {
      return errors['server'] as string;
    }
    switch (name) {
      case 'fullName':
        return 'Enter the full name (3 to 100 characters).';
      case 'email':
        return 'Enter a valid e-mail address.';
      case 'phoneNumber':
        return 'Use 7 to 20 digits, optionally starting with +.';
      case 'temporaryPassword':
        return `Use ${this.passwordRule}`;
      case 'licenceNumber':
        return 'Use at most 50 characters.';
      case 'joinedAt':
        return 'The join date cannot be in the future.';
      default:
        return 'Choose a role.';
    }
  }

  /** Puts each API message under its field; a conflict (409) goes under the e-mail or the licence number. */
  private showServerErrors(err: unknown): void {
    const fields = apiFieldErrors(err);
    const message = apiErrorMessage(err, 'The account could not be created. Please try again.');
    if (err instanceof HttpErrorResponse && err.status === 409) {
      if (/e-?mail/i.test(message)) {
        fields['email'] = message;
      } else if (/licen[cs]e/i.test(message)) {
        fields['licenceNumber'] = message;
      }
    }

    let shown = false;
    for (const [name, text] of Object.entries(fields)) {
      const control = this.form.get(name);
      if (control && control.enabled) {
        control.setErrors({ server: text });
        control.markAsTouched();
        shown = true;
      }
    }
    if (!shown) {
      this.error.set(message);
    }
  }
}
