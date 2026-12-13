import { describeCron } from './cron';

describe('describeCron', () => {
  it('describes daily and weekly schedules', () => {
    expect(describeCron('0 2 * * *')).toBe('Every day at 02:00');
    expect(describeCron('30 2 * * *')).toBe('Every day at 02:30');
    expect(describeCron('0 8 * * 0')).toBe('Every Sunday at 08:00');
    expect(describeCron('5 14 * * 7')).toBe('Every Sunday at 14:05');
    expect(describeCron('0 9 * * 3')).toBe('Every Wednesday at 09:00');
  });

  it('returns other schedules as they are', () => {
    expect(describeCron('*/5 * * * *')).toBe('*/5 * * * *');
    expect(describeCron('0 2 1 * *')).toBe('0 2 1 * *');
    expect(describeCron('0 8 * * 1-5')).toBe('0 8 * * 1-5');
    expect(describeCron('not a cron')).toBe('not a cron');
  });
});
