import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { Icon } from '../../ui/icon/icon';
import { badgeLook, EarnedBadgeDto } from '../../../models/badge.models';
import { LeaderboardApi } from '../../../services/leaderboard';

type ShelfState =
  { status: 'loading' } | { status: 'ready'; badges: EarnedBadgeDto[] } | { status: 'error' };

/** One badge on the shelf: how many times it was earned and when last. */
interface ShelfItem {
  badgeId: number;
  name: string;
  description: string;
  icon: string;
  count: number;
  lastEarnedAt: string;
}

/**
 * The badges a driver earned (brief §10.1), grouped by badge with a count, for the scorecard. With no `driverId` it
 * shows the signed-in driver's badges (GET /api/badges/me); with one, that driver's (staff).
 * A failed request hides the shelf: badges are extra information and must not break the scorecard.
 */
@Component({
  selector: 'app-badge-shelf',
  imports: [DatePipe, Icon, RouterLink],
  templateUrl: './badge-shelf.html',
  styleUrl: './badge-shelf.css',
})
export class BadgeShelf {
  private readonly api = inject(LeaderboardApi);

  readonly driverId = input<number | null>(null);

  protected readonly look = badgeLook;

  protected readonly state = toSignal(
    toObservable(this.driverId).pipe(
      switchMap((id) =>
        this.api.earned(id ?? undefined).pipe(
          map((badges): ShelfState => ({ status: 'ready', badges })),
          catchError(() => of<ShelfState>({ status: 'error' })),
          startWith<ShelfState>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as ShelfState },
  );

  protected readonly items = computed<ShelfItem[]>(() => {
    const state = this.state();
    if (state.status !== 'ready') {
      return [];
    }
    const byBadge = new Map<number, ShelfItem>();
    for (const badge of state.badges) {
      const item = byBadge.get(badge.badgeId);
      if (item) {
        item.count++;
        if (badge.earnedAt > item.lastEarnedAt) {
          item.lastEarnedAt = badge.earnedAt;
        }
      } else {
        byBadge.set(badge.badgeId, { ...badge, count: 1, lastEarnedAt: badge.earnedAt });
      }
    }
    return [...byBadge.values()].sort((a, b) => a.badgeId - b.badgeId);
  });
}
