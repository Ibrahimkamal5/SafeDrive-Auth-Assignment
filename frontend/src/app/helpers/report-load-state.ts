import { Observable, catchError, map, of, startWith } from 'rxjs';
import { apiErrorMessage } from './api-error';

export type ReportLoadState<T> =
  { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; message: string };

/** Keep loading, errors and empty/null results distinct; retries start a fresh request. */
export function reportLoadState<T>(request: Observable<T>): Observable<ReportLoadState<T>> {
  return request.pipe(
    map((data): ReportLoadState<T> => ({ status: 'ready', data })),
    catchError((error: unknown) =>
      of<ReportLoadState<T>>({ status: 'error', message: apiErrorMessage(error) }),
    ),
    startWith<ReportLoadState<T>>({ status: 'loading' }),
  );
}
