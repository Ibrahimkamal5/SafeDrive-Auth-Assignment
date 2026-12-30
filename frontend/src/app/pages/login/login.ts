import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icon } from '../../components/ui/icon/icon';
import { apiErrorMessage } from '../../helpers/api-error';
import { safeReturnUrl } from '../../helpers/validators';
import { Auth } from '../../services/auth';

/** Login page (FR-02, FR-03). After login the user goes back to the page they asked for, or home. */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, Icon, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  /** Query parameters, bound by the router (withComponentInputBinding). */
  readonly reason = input<string>();
  readonly returnUrl = input<string>();
  readonly registered = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
    password: ['', [Validators.required, Validators.maxLength(100)]],
  });

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: (user) => {
        const target = user.mustChangePassword
          ? '/change-password'
          : safeReturnUrl(this.returnUrl(), this.auth.homeUrl());
        void this.router.navigateByUrl(target);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err, 'Login failed. Please try again.'));
        this.submitting.set(false);
      },
    });
  }

  protected invalid(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }
}
