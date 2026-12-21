import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import type { BadgeDto, EarnedBadgeDto, LeaderboardDto } from '../models/badge.models';

/** Leaderboard and badges (brief §10.1). */
@Injectable({ providedIn: 'root' })
export class LeaderboardApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  /** GET /api/leaderboard: the ranking (a driver gets the top 10 and their own entry). */
  leaderboard(): Observable<LeaderboardDto> {
    return this.http.get<LeaderboardDto>(`${this.baseUrl}/api/leaderboard`);
  }

  /** GET /api/badges: the three badges and how to earn them. */
  badges(): Observable<BadgeDto[]> {
    return this.http.get<BadgeDto[]>(`${this.baseUrl}/api/badges`);
  }

  /** The badges of the signed-in driver (no id) or of one driver (staff). */
  earned(driverId?: number): Observable<EarnedBadgeDto[]> {
    const path = driverId ? `drivers/${driverId}` : 'me';
    return this.http.get<EarnedBadgeDto[]>(`${this.baseUrl}/api/badges/${path}`);
  }
}
