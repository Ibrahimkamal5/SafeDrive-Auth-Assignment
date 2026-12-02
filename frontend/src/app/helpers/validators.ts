import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * The same password rule as the API (SafeDrive.Core/Common/PasswordPolicy.cs), so the user sees the problem
 * before the request is sent. The API still checks it.
 */
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$/;

export const PASSWORD_RULE_TEXT =
  '8 to 100 characters with an upper-case letter, a lower-case letter and a digit.';

/** Form-group validator: sets { mismatch: true } when the two fields differ. */
export function matchFields(field: string, confirmField: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const value = group.get(field)?.value;
    const confirm = group.get(confirmField)?.value;
    return value && confirm && value !== confirm ? { mismatch: true } : null;
  };
}

/** Accepts only a path inside the app ("/vehicles"), never another site ("//evil.com", "https://..."). */
export function safeReturnUrl(url: string | null | undefined, fallback = '/'): string {
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\')) {
    return fallback;
  }
  return url.startsWith('/login') ? fallback : url;
}
