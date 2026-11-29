import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetails } from '../models/api.models';

/**
 * Turns any HTTP error into one message to show the user, following the API's ProblemDetails format.
 * Validation errors are joined; a network failure (status 0) gets a clear "cannot reach the server" text.
 */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }

  if (error.status === 0) {
    return 'Cannot reach the server. Check that the API is running.';
  }

  const body = error.error as ProblemDetails | string | null;
  if (typeof body === 'string' && body.trim().length > 0) {
    return body;
  }

  if (body && typeof body === 'object') {
    if (body.errors) {
      const messages = Object.values(body.errors).flat().filter(Boolean);
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }
    if (body.detail) {
      return body.detail;
    }
    if (body.title) {
      return body.title;
    }
  }

  return fallback;
}

/** Full URL for a path returned by the API, such as a photoUrl ("/uploads/users/x.png"). */
export function apiUrl(baseUrl: string, path: string | null | undefined): string | null {
  if (!path) {
    return null;
  }
  return /^https?:\/\//i.test(path) ? path : `${baseUrl}${path}`;
}
