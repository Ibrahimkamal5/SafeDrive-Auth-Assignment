const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * A recurring-job schedule in words, for the simple cron forms the jobs use: "0 2 * * *" → "Every day at 02:00",
 * "0 8 * * 0" → "Every Sunday at 08:00". Anything else is returned as it is.
 */
export function describeCron(cron: string): string {
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) {
    return cron;
  }
  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;
  if (!/^\d{1,2}$/.test(minute) || !/^\d{1,2}$/.test(hour) || dayOfMonth !== '*' || month !== '*') {
    return cron;
  }
  const time = `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
  if (dayOfWeek === '*') {
    return `Every day at ${time}`;
  }
  if (/^[0-7]$/.test(dayOfWeek)) {
    return `Every ${DAYS[Number(dayOfWeek) % 7]} at ${time}`;
  }
  return cron;
}
