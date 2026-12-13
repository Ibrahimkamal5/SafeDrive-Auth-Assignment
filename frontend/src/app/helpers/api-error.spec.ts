import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage, apiFieldErrors, apiUrl } from './api-error';

describe('apiErrorMessage', () => {
  it('joins validation messages', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { title: 'One or more validation errors occurred.', errors: { PageSize: ['PageSize must be between 1 and 100.'] } },
    });
    expect(apiErrorMessage(error)).toBe('PageSize must be between 1 and 100.');
  });

  it('prefers detail over title', () => {
    const error = new HttpErrorResponse({ status: 409, error: { title: 'Conflict', detail: 'A user with this email already exists.' } });
    expect(apiErrorMessage(error)).toBe('A user with this email already exists.');
  });

  it('uses the title when there is no detail', () => {
    const error = new HttpErrorResponse({ status: 404, error: { title: 'Vehicle not found.' } });
    expect(apiErrorMessage(error)).toBe('Vehicle not found.');
  });

  it('explains a network failure', () => {
    const error = new HttpErrorResponse({ status: 0 });
    expect(apiErrorMessage(error)).toContain('Cannot reach the server');
  });

  it('falls back for unknown errors', () => {
    expect(apiErrorMessage(new Error('boom'), 'Fallback')).toBe('Fallback');
  });
});

describe('apiFieldErrors', () => {
  it('returns one message per field, keyed by the form control name', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        errors: {
          FullName: ['The FullName field is required.'],
          '$.joinedAt': ['The date is not valid.'],
          PhoneNumber: ['Too short.', 'Digits only.'],
        },
      },
    });
    expect(apiFieldErrors(error)).toEqual({
      fullName: 'The FullName field is required.',
      joinedAt: 'The date is not valid.',
      phoneNumber: 'Too short. Digits only.',
    });
  });

  it('is empty for errors without field messages', () => {
    expect(
      apiFieldErrors(new HttpErrorResponse({ status: 409, error: { detail: 'Taken.' } })),
    ).toEqual({});
    expect(
      apiFieldErrors(new HttpErrorResponse({ status: 400, error: { detail: 'Bad.' } })),
    ).toEqual({});
    expect(apiFieldErrors(new Error('boom'))).toEqual({});
  });
});

describe('apiUrl', () => {
  it('prefixes relative paths and keeps absolute ones', () => {
    expect(apiUrl('https://api.test', '/uploads/users/a.png')).toBe('https://api.test/uploads/users/a.png');
    expect(apiUrl('', '/uploads/users/a.png')).toBe('/uploads/users/a.png');
    expect(apiUrl('', 'https://cdn.test/a.png')).toBe('https://cdn.test/a.png');
    expect(apiUrl('', null)).toBeNull();
  });
});
