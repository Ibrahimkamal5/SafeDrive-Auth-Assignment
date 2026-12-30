import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage, apiFieldErrors } from '../../helpers/api-error';
import {
  matchFields,
  PASSWORD_PATTERN,
  PASSWORD_RULE_TEXT,
  PHONE_PATTERN,
  trimmedLength,
} from '../../helpers/validators';
import { Auth } from '../../services/auth';

type RegisterField = 'fullName' | 'email' | 'phoneNumber' | 'password' | 'confirmPassword';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: '../auth-form.css',
})
export class Register {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  protected readonly passwordRule = PASSWORD_RULE_TEXT;

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      fullName: ['', [Validators.required, trimmedLength(3, 100), Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
      phoneNumber: ['', [Validators.required, Validators.pattern(PHONE_PATTERN)]],
      password: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: matchFields('password', 'confirmPassword') },
  );

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);
    this.auth
      .register({ ...value, fullName: value.fullName.trim(), email: value.email.trim() })
      .subscribe({
        next: () => void this.router.navigate(['/login'], { queryParams: { registered: '1' } }),
        error: (err: unknown) => {
          this.submitting.set(false);
          const fields = apiFieldErrors(err);
          if (err instanceof HttpErrorResponse && err.status === 409) {
            fields['email'] = apiErrorMessage(err, 'This e-mail is already registered.');
          }
          let shown = false;
          for (const [name, message] of Object.entries(fields)) {
            const control = this.form.get(name);
            if (control) {
              control.setErrors({ server: message });
              control.markAsTouched();
              shown = true;
            }
          }
          if (!shown) {
            this.error.set(
              apiErrorMessage(err, 'Your account could not be created. Please try again.'),
            );
          }
        },
      });
  }

  protected invalid(name: RegisterField): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected message(name: RegisterField): string {
    const errors = this.form.controls[name].errors ?? {};
    if (errors['server']) {
      return errors['server'] as string;
    }
    switch (name) {
      case 'fullName':
        return 'Enter your full name (3 to 100 characters).';
      case 'email':
        return 'Enter a valid e-mail address.';
      case 'phoneNumber':
        return 'Enter a valid phone number.';
      case 'password':
        return `Use ${this.passwordRule}`;
      case 'confirmPassword':
        return 'Confirm your password.';
    }
  }

  protected passwordsMismatch(): boolean {
    return this.form.hasError('mismatch') && this.form.controls.confirmPassword.touched;
  }

  protected togglePassword(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.showPassword.set(event.target.checked);
    }
  }
}
