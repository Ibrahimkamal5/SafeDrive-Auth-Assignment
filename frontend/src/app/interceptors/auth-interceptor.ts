import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { ProblemDetails } from '../models/api.models';
import { Auth } from '../services/auth';

const PASSWORD_CHANGE_REQUIRED = 'Password change required';

/**
 * FR-03: adds "Authorization: Bearer <token>" to every API request and handles the answers that concern the
 * session for the whole app:
 *  - 401 on a request that carried a token: the token expired, or the account was deactivated or its role
 *    changed (the API re-checks every request) → end the session and open the login page.
 *  - 403 "Password change required": the user still has the temporary password → open the change-password page.
 * The error is passed on, so the page can still show its own message.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isApiRequest(request.url)) {
    return next(request);
  }

  const auth = inject(Auth);
  const router = inject(Router);
  const token = auth.token();
  const authorized = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authorized).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 401 && token) {
          auth.logout('expired');
        } else if (
          error.status === 403 &&
          (error.error as ProblemDetails | null)?.title === PASSWORD_CHANGE_REQUIRED
        ) {
          void router.navigate(['/change-password']);
        }
      }
      return throwError(() => error);
    }),
  );
};

/** Only our own API gets the token, never another site. */
function isApiRequest(url: string): boolean {
  return url.startsWith(`${environment.apiBaseUrl}/api/`);
}
