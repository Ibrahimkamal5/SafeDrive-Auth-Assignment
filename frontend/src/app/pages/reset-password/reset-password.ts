import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiErrorMessage, apiFieldErrors } from '../../helpers/api-error';
import { matchFields, PASSWORD_PATTERN, PASSWORD_RULE_TEXT } from '../../helpers/validators';
import { Auth } from '../../services/auth';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: '../auth-form.css',
})
export class ResetPassword {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  protected readonly passwordRule = PASSWORD_RULE_TEXT;

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      token: [
        inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '',
        Validators.required,
      ],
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
      if (!this.form.controls.token.value) {
        this.error.set('This reset link is invalid or expired. Request a new link.');
      }
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.auth.resetPassword(this.form.getRawValue()).subscribe({
      next: () => void this.router.navigate(['/login'], { queryParams: { reason: 'reset' } }),
      error: (err: unknown) => {
        this.submitting.set(false);
        const fields = apiFieldErrors(err);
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
            apiErrorMessage(err, 'That reset link is invalid or expired. Request another one.'),
          );
        }
      },
    });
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
