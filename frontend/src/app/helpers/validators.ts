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

/**
 * Control validator for text whose trimmed length must be between min and max, so a value of only spaces does
 * not pass. Sets { trimmedLength: { min, max, actual } }. An empty value is left to Validators.required.
 */
export function trimmedLength(min: number, max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = typeof control.value === 'string' ? control.value : '';
    if (!value) {
      return null;
    }
    const actual = value.trim().length;
    return actual >= min && actual <= max ? null : { trimmedLength: { min, max, actual } };
  };
}

/**
 * Control validator for a date and time (a datetime-local value such as "2026-12-21T10:30") that must be in the
 * future. Sets { futureDateTime: true } for a past or unreadable value. An empty value is left to
 * Validators.required.
 */
export function futureDateTime(now: () => number = Date.now): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value as string | null;
    if (!value) {
      return null;
    }
    const time = new Date(value).getTime();
    return Number.isNaN(time) || time <= now() ? { futureDateTime: true } : null;
  };
}

/** Control validator for a list that needs at least one item, such as the selected events. Sets { atLeastOne: true }. */
export function atLeastOne(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    Array.isArray(control.value) && control.value.length > 0 ? null : { atLeastOne: true };
}

/** Accepts only a path inside the app ("/vehicles"), never another site ("//evil.com", "https://..."). */
export function safeReturnUrl(url: string | null | undefined, fallback = '/'): string {
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\')) {
    return fallback;
  }
  return url.startsWith('/login') ? fallback : url;
}

/** Same rule as the API (UserFieldRules.PhonePattern): 7 to 20 characters of digits, spaces or dashes, optional +. */
export const PHONE_PATTERN = /^\+?[0-9][0-9 -]{6,18}$/;

/**
 * A random temporary password that meets PASSWORD_PATTERN: 10 characters with at least one upper-case letter,
 * one lower-case letter and one digit. Letters that look alike (I, l, O, 0, 1) are left out, so it is easy to
 * read out to the new user.
 */
export function generateTemporaryPassword(random: (max: number) => number = randomInt): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;
  const pick = (set: string) => set[random(set.length)];

  const chars = [pick(upper), pick(lower), pick(digits)];
  while (chars.length < 10) {
    chars.push(pick(all));
  }
  // Shuffle, so the first three characters are not always upper, lower, digit.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function randomInt(max: number): number {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return value[0] % max;
}
