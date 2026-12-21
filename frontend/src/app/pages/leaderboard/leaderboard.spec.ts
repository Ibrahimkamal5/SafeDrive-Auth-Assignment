import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { BadgeDto, LeaderboardDto, LeaderboardEntryDto } from '../../models/badge.models';
import { Auth } from '../../services/auth';
import { Leaderboard } from './leaderboard';

const BADGES: BadgeDto[] = [
  { id: 1, name: 'Smooth Driver', description: 'No harsh braking for a week', icon: 'smooth' },
  { id: 2, name: 'Clean Month', description: '90+ for 30 days', icon: 'clean' },
  { id: 3, name: 'Most Improved', description: 'Biggest rise of the month', icon: 'improved' },
];

function entry(rank: number, overrides: Partial<LeaderboardEntryDto> = {}): LeaderboardEntryDto {
  return {
    rank,
    driverId: rank,
    fullName: `Driver ${rank}`,
    photoUrl: null,
    score: 100 - rank,
    riskLevel: 'Low',
    isMe: false,
    badges: [],
    ...overrides,
  };
}

function board(
  entries: LeaderboardEntryDto[],
  me: LeaderboardEntryDto | null = null,
): LeaderboardDto {
  return {
    entries,
    me,
    rankedDrivers: Math.max(entries.length, me?.rank ?? 0),
    generatedAt: '2026-12-21T09:00:00Z',
  };
}

describe('Leaderboard page (brief §10.1)', () => {
  let fixture: ComponentFixture<Leaderboard>;
  let http: HttpTestingController;
  let el: HTMLElement;

  async function setup(role: 'Admin' | 'Driver', data: LeaderboardDto): Promise<void> {
    TestBed.configureTestingModule({
      imports: [Leaderboard],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { user: () => ({ id: 13, role }) } },
      ],
    });
    fixture = TestBed.createComponent(Leaderboard);
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/leaderboard').flush(data);
    http.expectOne('/api/badges').flush(BADGES);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => {
    http.match((r) => r.url.startsWith('/api/badges/')).forEach((r) => r.flush([]));
    http.verify();
  });

  it('puts the winner in the middle of the podium and lists the rest below', async () => {
    await setup('Admin', board([1, 2, 3, 4, 5].map((r) => entry(r))));

    const places = Array.from(el.querySelectorAll('.podium-place'));
    expect(places.map((p) => p.querySelector('.podium-step')?.textContent?.trim())).toEqual([
      '#2',
      '#1',
      '#3',
    ]);
    expect(places[1].classList).toContain('place-gold');
    expect(el.querySelectorAll('tbody .rank-row')).toHaveLength(2);
  });

  it('gives staff risk levels and links to each scorecard', async () => {
    await setup('Admin', board([1, 2, 3, 4].map((r) => entry(r, { riskLevel: 'Medium' }))));

    expect(el.querySelector('thead')?.textContent).toContain('Risk');
    expect(el.querySelector('tbody a.driver-name')?.getAttribute('href')).toBe('/drivers/4');
    expect(el.querySelector('tbody app-risk-badge')?.textContent).toContain('Medium');
  });

  it("shows a driver's own rank, even below the top 10, and their badges", async () => {
    const top = Array.from({ length: 10 }, (_, i) => entry(i + 1, { riskLevel: null }));
    const me = entry(13, {
      isMe: true,
      badges: [{ badgeId: 1, name: 'Smooth Driver', icon: 'smooth', count: 2 }],
    });
    await setup('Driver', board(top, me));

    expect(el.querySelector('.my-rank-value')?.textContent).toContain('#13');
    expect(el.querySelector('thead')?.textContent).not.toContain('Risk');
    const rows = el.querySelectorAll('tbody .rank-row');
    expect(rows).toHaveLength(8);
    expect(rows[7].classList).toContain('is-me');
    expect(el.querySelector('.gap-row')).not.toBeNull();
    expect(el.querySelector('tbody a.driver-name')).toBeNull();
    expect(el.querySelector('app-badge-shelf')).not.toBeNull();
  });

  it('tells a driver without a score how to get ranked', async () => {
    await setup('Driver', board([]));
    expect(el.textContent).toContain('Not ranked yet');
    expect(el.textContent).toContain('Nobody is ranked yet');
  });

  it('lists the three badges and how to earn them', async () => {
    await setup('Admin', board([entry(1)]));
    const items = Array.from(el.querySelectorAll('.catalog-item'));
    expect(items.map((i) => i.querySelector('.catalog-name')?.textContent?.trim())).toEqual([
      'Smooth Driver',
      'Clean Month',
      'Most Improved',
    ]);
    expect(el.querySelector('app-badge-shelf')).toBeNull();
  });

  it('shows the API error and loads again on "Try again"', async () => {
    TestBed.configureTestingModule({
      imports: [Leaderboard],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { user: () => ({ id: 1, role: 'Admin' }) } },
      ],
    });
    fixture = TestBed.createComponent(Leaderboard);
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http
      .expectOne('/api/leaderboard')
      .flush({ detail: 'Server down' }, { status: 500, statusText: 'Error' });
    // forkJoin cancels the badge request when the leaderboard fails.
    expect(http.match('/api/badges').every((r) => r.cancelled)).toBe(true);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Server down');

    (el.querySelector('app-empty-state button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne('/api/leaderboard').flush(board([entry(1)]));
    http.expectOne('/api/badges').flush(BADGES);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Driver 1');
  });
});
