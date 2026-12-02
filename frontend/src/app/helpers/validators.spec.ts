import { FormControl, FormGroup } from '@angular/forms';
import { PASSWORD_PATTERN, matchFields, safeReturnUrl } from './validators';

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
});
