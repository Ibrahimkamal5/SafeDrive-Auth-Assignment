import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Icon } from '../../components/ui/icon/icon';
import { Router } from '@angular/router';
import { apiErrorMessage } from '../../helpers/api-error';
import { PASSWORD_PATTERN, PASSWORD_RULE_TEXT, matchFields } from '../../helpers/validators';
import { Auth } from '../../services/auth';

type Field = 'currentPassword' | 'newPassword' | 'confirmPassword';

/**
 * Change password (FR-01). Required at first login, when the account still has the temporary password from the
 * Admin; any signed-in user can also open it from the user menu.
 */
@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule, Icon],
  templateUrl: './change-password.html',
  styleUrl: './change-password.css',
})
export class ChangePassword {
  protected readonly auth = inject(Auth);
  private readonly router = inject(Router);

  protected readonly rule = PASSWORD_RULE_TEXT;

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      currentPassword: ['', [Validators.required, Validators.maxLength(100)]],
      newPassword: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: matchFields('newPassword', 'confirmPassword') },
  );

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly done = signal(false);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const forced = this.auth.mustChangePassword();
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);

    this.auth.changePassword({ currentPassword, newPassword }).subscribe({
      next: () => {
        this.submitting.set(false);
        if (forced) {
          void this.router.navigateByUrl(this.auth.homeUrl());
          return;
        }
        this.done.set(true);
        this.form.reset();
      },
      error: (err) => {
        this.error.set(
          apiErrorMessage(err, 'The password could not be changed. Please try again.'),
        );
        this.submitting.set(false);
      },
    });
  }

  protected invalid(name: Field): boolean {
    const control = this.form.controls[name];
    const mismatch = name === 'confirmPassword' && this.form.hasError('mismatch');
    return (control.invalid || mismatch) && (control.touched || control.dirty);
  }

  protected logout(): void {
    this.auth.logout();
  }
}
