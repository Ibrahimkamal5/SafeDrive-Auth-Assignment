import { formatDuration } from './duration';

describe('formatDuration', () => {
  const start = '2026-12-06T10:00:00Z';

  it('shows minutes under an hour and hours with two-digit minutes above', () => {
    expect(formatDuration(start, '2026-12-06T10:45:30Z')).toBe('45 min');
    expect(formatDuration(start, '2026-12-06T12:05:00Z')).toBe('2 h 05 min');
  });

  it('shows "< 1 min" for a trip that just started', () => {
    expect(formatDuration(start, '2026-12-06T10:00:40Z')).toBe('< 1 min');
  });

  it('counts up to now for a trip in progress', () => {
    expect(formatDuration(start, null, Date.parse('2026-12-06T11:30:00Z'))).toBe('1 h 30 min');
  });
});
