import { FormControl, FormGroup } from '@angular/forms';
import {
  PASSWORD_PATTERN,
  PHONE_PATTERN,
  atLeastOne,
  futureDateTime,
  generateTemporaryPassword,
  matchFields,
  safeReturnUrl,
  trimmedLength,
} from './validators';

describe('validators', () => {
  it('password rule matches the API policy', () => {
    expect(PASSWORD_PATTERN.test('Driver@123')).toBe(true);
    expect(PASSWORD_PATTERN.test('abcdefg1')).toBe(false); // no upper-case
    expect(PASSWORD_PATTERN.test('ABCDEFG1')).toBe(false); // no lower-case
    expect(PASSWORD_PATTERN.test('Abcdefgh')).toBe(false); // no digit
    expect(PASSWORD_PATTERN.test('Ab1')).toBe(false); // too short
  });

  it('matchFields reports different values', () => {
    const group = new FormGroup(
      { a: new FormControl('One@1234'), b: new FormControl('Two@1234') },
      { validators: matchFields('a', 'b') },
    );
    expect(group.hasError('mismatch')).toBe(true);
    group.controls.b.setValue('One@1234');
    expect(group.hasError('mismatch')).toBe(false);
  });

  it('safeReturnUrl keeps app paths and rejects other sites', () => {
    expect(safeReturnUrl('/vehicles?page=2')).toBe('/vehicles?page=2');
    expect(safeReturnUrl('//evil.com')).toBe('/');
    expect(safeReturnUrl('https://evil.com')).toBe('/');
    expect(safeReturnUrl('/login?reason=expired')).toBe('/');
    expect(safeReturnUrl(undefined, '/home')).toBe('/home');
  });

  it('phone rule matches the API rule', () => {
    expect(PHONE_PATTERN.test('0791234567')).toBe(true);
    expect(PHONE_PATTERN.test('+962 79 555 0001')).toBe(true);
    expect(PHONE_PATTERN.test('079-123-4567')).toBe(true);
    expect(PHONE_PATTERN.test('12345')).toBe(false);
    expect(PHONE_PATTERN.test('abc1234567')).toBe(false);
  });

  it('generated temporary passwords meet the password rule', () => {
    for (let i = 0; i < 50; i++) {
      const password = generateTemporaryPassword();
      expect(password).toHaveLength(10);
      expect(PASSWORD_PATTERN.test(password)).toBe(true);
      expect(password).not.toMatch(/[IlO01]/);
    }
  });

  it('a generated password always has every kind of character, even with the same random value', () => {
    const password = generateTemporaryPassword(() => 0);
    expect(PASSWORD_PATTERN.test(password)).toBe(true);
  });

  it('trimmedLength ignores spaces around the text and leaves an empty value to required', () => {
    const control = new FormControl('', trimmedLength(3, 10));
    expect(control.errors).toBeNull();

    control.setValue('   ab   ');
    expect(control.errors).toEqual({ trimmedLength: { min: 3, max: 10, actual: 2 } });

    control.setValue('  abc  ');
    expect(control.errors).toBeNull();

    control.setValue('x'.repeat(11));
    expect(control.hasError('trimmedLength')).toBe(true);
  });

  it('futureDateTime accepts only a time after now', () => {
    const now = new Date('2026-12-20T12:00').getTime();
    const control = new FormControl(
      '',
      futureDateTime(() => now),
    );
    expect(control.errors).toBeNull();

    control.setValue('2026-12-20T12:00');
    expect(control.errors).toEqual({ futureDateTime: true });

    control.setValue('2026-12-20T12:01');
    expect(control.errors).toBeNull();

    control.setValue('not a date');
    expect(control.errors).toEqual({ futureDateTime: true });
  });

  it('atLeastOne needs a list with one item or more', () => {
    const control = new FormControl<number[]>([], atLeastOne());
    expect(control.errors).toEqual({ atLeastOne: true });

    control.setValue([12]);
    expect(control.errors).toBeNull();
  });
});
