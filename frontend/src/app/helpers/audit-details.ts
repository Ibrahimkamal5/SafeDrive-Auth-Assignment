/** One line of an audit row's details: "Penalty points: 10 → 12". */
export interface AuditDetail {
  label: string;
  value: string;
  /** For a change: the old and the new value, shown as two chips with an arrow. */
  from?: string;
  to?: string;
}

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

/** "penaltyPoints" → "Penalty points", "tripId" → "Trip id" → "Trip". */
export function humanizeKey(key: string): string {
  const words = key
    .replace(/Id$/, '')
    .replace(/Ids$/, 's')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A detail value as text: dates in UTC, true/false as Yes/No, lists joined, role names spaced. */
export function formatDetailValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (Array.isArray(value)) {
    return value.length ? value.map(formatDetailValue).join(', ') : 'None';
  }
  if (typeof value === 'string' && ISO_DATE_TIME.test(value)) {
    const date = new Date(
      value.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`,
    );
    return Number.isNaN(date.getTime()) ? value : `${dateTime.format(date)} UTC`;
  }
  if (typeof value === 'string') {
    return value === 'SafetyManager' ? 'Safety Manager' : value;
  }
  return String(value);
}

function isChange(value: unknown): value is { from: unknown; to: unknown } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'from' in value &&
    'to' in value
  );
}

/**
 * Turns the JSON text of an audit row into readable lines. A `{ from, to }` value becomes a change; a nested object
 * (for example `changes`) is flattened into its own lines. Text that is not JSON is shown as one line.
 */
export function describeAuditDetails(details: string | null): AuditDetail[] {
  if (!details) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(details);
  } catch {
    return [{ label: 'Details', value: details }];
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return [{ label: 'Details', value: formatDetailValue(parsed) }];
  }

  const lines: AuditDetail[] = [];
  const visit = (record: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(record)) {
      if (value === null || value === undefined) {
        continue;
      }
      if (isChange(value)) {
        const from = formatDetailValue(value.from);
        const to = formatDetailValue(value.to);
        lines.push({ label: humanizeKey(key), value: `${from} → ${to}`, from, to });
      } else if (typeof value === 'object' && !Array.isArray(value)) {
        visit(value as Record<string, unknown>);
      } else {
        lines.push({ label: humanizeKey(key), value: formatDetailValue(value) });
      }
    }
  };
  visit(parsed as Record<string, unknown>);
  return lines;
}
