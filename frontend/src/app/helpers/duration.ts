/**
 * Length of a trip for display: "45 min", "2 h 05 min". Under a minute shows "< 1 min".
 * `end` defaults to now, for a trip still in progress.
 */
export function formatDuration(
  start: string | Date,
  end: string | Date | null = null,
  now = Date.now(),
): string {
  const from = new Date(start).getTime();
  const to = end === null ? now : new Date(end).getTime();
  const minutes = Math.max(0, Math.floor((to - from) / 60_000));
  if (minutes < 1) {
    return '< 1 min';
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours === 0 ? `${rest} min` : `${hours} h ${String(rest).padStart(2, '0')} min`;
}
