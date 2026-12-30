import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { apiErrorMessage } from '../../helpers/api-error';
import { Auth } from '../../services/auth';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: '../auth-form.css',
})
export class ForgotPassword {
  private readonly auth = inject(Auth);
  protected readonly isDevelopment = !environment.production;

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
  });
  protected readonly submitting = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.auth.requestPasswordReset({ email: this.form.controls.email.value.trim() }).subscribe({
      next: () => {
        this.sent.set(true);
        this.submitting.set(false);
      },
      error: (err: unknown) => {
        this.error.set(
          apiErrorMessage(err, 'We could not process that request. Please try again.'),
        );
        this.submitting.set(false);
      },
    });
  }
}
