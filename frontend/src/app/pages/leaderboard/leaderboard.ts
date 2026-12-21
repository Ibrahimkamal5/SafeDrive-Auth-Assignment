import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { BadgeShelf } from '../../components/reporting/badge-shelf/badge-shelf';
import { Avatar } from '../../components/ui/avatar/avatar';
import { EmptyState } from '../../components/ui/empty-state/empty-state';
import { Icon } from '../../components/ui/icon/icon';
import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { RiskBadge } from '../../components/ui/risk-badge/risk-badge';
import { ScorePill } from '../../components/ui/score-pill/score-pill';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { apiErrorMessage } from '../../helpers/api-error';
import {
  badgeLook,
  BadgeDto,
  LeaderboardDto,
  LeaderboardEntryDto,
} from '../../models/badge.models';
import { Auth } from '../../services/auth';
import { LeaderboardApi } from '../../services/leaderboard';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; board: LeaderboardDto; badges: BadgeDto[] }
  | { status: 'error'; message: string };

/** Podium order on screen: 2nd, 1st, 3rd, so the winner stands in the middle. */
const PODIUM_ORDER = [1, 0, 2];

/**
 * Leaderboard (brief §10.1, extra feature): drivers ranked by their 30-day score, with the badges they hold.
 *
 * - Drivers see the top 10, their own rank (even outside the top 10) and their badges; other drivers' risk levels
 *   are hidden by the API.
 * - Admins and Safety Managers see the full ranking with risk levels and can open each driver's scorecard.
 * - Everyone sees the three badges and how to earn them; badges are awarded by the nightly job.
 */
@Component({
  selector: 'app-leaderboard',
  imports: [
    Avatar,
    BadgeShelf,
    DatePipe,
    DecimalPipe,
    EmptyState,
    Icon,
    NgTemplateOutlet,
    PageHeader,
    Panel,
    RiskBadge,
    RouterLink,
    ScorePill,
    Skeleton,
  ],
  templateUrl: './leaderboard.html',
  styleUrl: './leaderboard.css',
})
export class Leaderboard {
  private readonly api = inject(LeaderboardApi);
  private readonly auth = inject(Auth);

  protected readonly look = badgeLook;
  protected readonly isDriver = computed(() => this.auth.user()?.role === 'Driver');

  /** Bumped by "Try again" and "Refresh". */
  private readonly reloads = signal(0);

  protected readonly state = toSignal(
    toObservable(this.reloads).pipe(
      switchMap(() =>
        forkJoin({ board: this.api.leaderboard(), badges: this.api.badges() }).pipe(
          map(({ board, badges }): LoadState => ({ status: 'ready', board, badges })),
          catchError((error: unknown) =>
            of<LoadState>({ status: 'error', message: apiErrorMessage(error) }),
          ),
          startWith<LoadState>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as LoadState },
  );

  protected readonly board = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.board : null;
  });

  /** The top three, in podium order (2nd, 1st, 3rd). */
  protected readonly podium = computed(() => {
    const entries = this.board()?.entries ?? [];
    return entries.length < 3 ? [] : PODIUM_ORDER.map((index) => entries[index]);
  });

  /** Everyone below the podium (all entries when there are fewer than three). */
  protected readonly rest = computed(() => {
    const entries = this.board()?.entries ?? [];
    return entries.length < 3 ? entries : entries.slice(3);
  });

  /** The driver's own row when it is not on the list shown (rank 11 or lower). */
  protected readonly myRowOutsideTop = computed(() => {
    const board = this.board();
    if (!board?.me) {
      return null;
    }
    return board.entries.some((e) => e.isMe) ? null : board.me;
  });

  protected medal(rank: number): string {
    return rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : '';
  }

  protected badgeTitle(entry: LeaderboardEntryDto): string {
    return entry.badges.map((b) => (b.count > 1 ? `${b.name} ×${b.count}` : b.name)).join(', ');
  }

  protected reload(): void {
    this.reloads.update((count) => count + 1);
  }
}
