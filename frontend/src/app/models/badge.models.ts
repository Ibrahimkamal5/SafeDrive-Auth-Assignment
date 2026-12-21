import type { IconName } from '../components/ui/icon/icons';
import type { Tone } from '../helpers/format';
import type { RiskLevel } from './user.models';

/** A badge drivers can earn (GET /api/badges). Brief §10.1, extra feature. */
export interface BadgeDto {
  id: number;
  name: string;
  description: string;
  /** smooth, clean or improved: see BADGE_LOOKS. */
  icon: string;
}

/** A badge one driver earned (GET /api/badges/me, GET /api/badges/drivers/{id}). */
export interface EarnedBadgeDto {
  badgeId: number;
  name: string;
  description: string;
  icon: string;
  earnedAt: string;
}

/** A badge a ranked driver holds, and how many times. */
export interface BadgeCountDto {
  badgeId: number;
  name: string;
  icon: string;
  count: number;
}

export interface LeaderboardEntryDto {
  /** Equal scores share a rank: 1, 2, 2, 4. */
  rank: number;
  driverId: number;
  fullName: string;
  photoUrl: string | null;
  score: number;
  /** Null for other drivers when a driver is looking. */
  riskLevel: RiskLevel | null;
  isMe: boolean;
  badges: BadgeCountDto[];
}

/** GET /api/leaderboard: drivers get the top 10 and `me`; staff get the full ranking. */
export interface LeaderboardDto {
  entries: LeaderboardEntryDto[];
  me: LeaderboardEntryDto | null;
  rankedDrivers: number;
  generatedAt: string;
}

/** How each badge looks: its icon and colour. Unknown keys fall back to a medal. */
export const BADGE_LOOKS: Readonly<Record<string, { icon: IconName; tone: Tone }>> = {
  smooth: { icon: 'steering', tone: 'info' },
  clean: { icon: 'sparkle', tone: 'success' },
  improved: { icon: 'trend-up', tone: 'warning' },
};

export function badgeLook(icon: string): { icon: IconName; tone: Tone } {
  return BADGE_LOOKS[icon] ?? { icon: 'medal', tone: 'primary' };
}
