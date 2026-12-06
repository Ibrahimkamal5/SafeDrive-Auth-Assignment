import { RiskLevel } from '../models/user.models';

/**
 * Small display helpers shared by the UI kit and the pages (#79). They hold the SafeDrive rules for how scores and
 * risk levels look, so every page colours them the same way.
 */

/** Visual tone of a status: the same names as the badge and score-pill styles. */
export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'neutral';

/** FR-17 thresholds: Low risk from 80, Medium from 60, High below 60. */
export const RISK_THRESHOLDS = { low: 80, medium: 60 } as const;

/** Risk level of a score (FR-17); null when there is no score ("No data"). */
export function riskLevelOf(score: number | null | undefined): RiskLevel | null {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return null;
  }
  if (score >= RISK_THRESHOLDS.low) {
    return 'Low';
  }
  return score >= RISK_THRESHOLDS.medium ? 'Medium' : 'High';
}

/** Tone of a risk level: Low is good (green), Medium amber, High red, no data grey. */
export function riskTone(level: RiskLevel | string | null | undefined): Tone {
  switch (level) {
    case 'Low':
      return 'success';
    case 'Medium':
      return 'warning';
    case 'High':
      return 'danger';
    default:
      return 'neutral';
  }
}

/** Tone of a trip or driver score, using the risk thresholds. */
export function scoreTone(score: number | null | undefined): Tone {
  return riskTone(riskLevelOf(score));
}

/** A score for display: one decimal at most, "—" when there is none. */
export function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return '—';
  }
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

/** Up to two initials of a name: "Aya Al-Jayousi" → "AA". */
export function initials(name: string | null | undefined): string {
  return (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

/** Avatar background colours: dark enough for white initials (contrast 4.5:1 or better). */
export const AVATAR_COLORS = [
  '#2563EB',
  '#7C3AED',
  '#0F766E',
  '#C2410C',
  '#BE185D',
  '#4338CA',
  '#15803D',
  '#B45309',
] as const;

/** The same colour for the same name, every time. */
export function avatarColor(name: string | null | undefined): string {
  let hash = 0;
  for (const char of name ?? '') {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]!;
}
