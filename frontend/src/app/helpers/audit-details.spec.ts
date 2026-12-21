import { describeAuditDetails, formatDetailValue, humanizeKey } from './audit-details';

describe('audit details', () => {
  it('turns camelCase keys into words and drops the "Id" suffix', () => {
    expect(humanizeKey('penaltyPoints')).toBe('Penalty points');
    expect(humanizeKey('tripId')).toBe('Trip');
    expect(humanizeKey('eventIds')).toBe('Events');
  });

  it('formats dates in UTC, booleans, lists and role names', () => {
    expect(formatDetailValue('2026-12-18T09:00:00Z')).toBe('18 Dec 2026, 09:00 UTC');
    expect(formatDetailValue('2026-12-18T09:00:00')).toBe('18 Dec 2026, 09:00 UTC');
    expect(formatDetailValue(true)).toBe('Yes');
    expect(formatDetailValue([3, 4])).toBe('3, 4');
    expect(formatDetailValue([])).toBe('None');
    expect(formatDetailValue('SafetyManager')).toBe('Safety Manager');
  });

  it('shows a { from, to } value as a change and flattens nested objects', () => {
    const lines = describeAuditDetails(
      '{"rule":"Speeding","penaltyPoints":{"from":10,"to":12},"changes":{"scheduledAt":{"from":"2026-12-20T09:00:00Z","to":"2026-12-22T10:30:00Z"}},"note":null}',
    );
    expect(lines).toEqual([
      { label: 'Rule', value: 'Speeding' },
      { label: 'Penalty points', value: '10 → 12', from: '10', to: '12' },
      {
        label: 'Scheduled at',
        value: '20 Dec 2026, 09:00 UTC → 22 Dec 2026, 10:30 UTC',
        from: '20 Dec 2026, 09:00 UTC',
        to: '22 Dec 2026, 10:30 UTC',
      },
    ]);
  });

  it('keeps text that is not JSON, and returns nothing for no details', () => {
    expect(describeAuditDetails('plain text')).toEqual([{ label: 'Details', value: 'plain text' }]);
    expect(describeAuditDetails(null)).toEqual([]);
  });
});
