import { StatusPipe } from './status-pipe';

describe('StatusPipe', () => {
  const pipe = new StatusPipe();

  it('shows Active for an active account', () => {
    expect(pipe.transform(true)).toBe('Active');
  });

  it('shows Inactive for a deactivated account', () => {
    expect(pipe.transform(false)).toBe('Inactive');
  });

  it('treats a missing value as inactive', () => {
    expect(pipe.transform(null)).toBe('Inactive');
    expect(pipe.transform(undefined)).toBe('Inactive');
  });
});
