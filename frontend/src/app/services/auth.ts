import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { homeUrlFor } from '../helpers/navigation';
import {
  ChangePasswordRequest,
  LoginRequest,
  LoginResponse,
  LogoutReason,
  RegisterRequest,
  RequestPasswordResetRequest,
  ResetPasswordRequest,
} from '../models/auth.models';
import { UserSummary } from '../models/user.models';

const STORAGE_KEY = 'safedrive.session';
/** setTimeout cannot wait longer than this (about 24.8 days). */
const MAX_TIMER_MS = 2_147_483_647;

/** What is kept in localStorage between visits. */
interface StoredSession {
  token: string;
  expiresAt: string;
  user: UserSummary;
}

/**
 * The signed-in user and their token (FR-03). The token is kept in localStorage so a page refresh keeps the
 * session; it is removed on logout and when it expires, and the user is sent to the login page.
 * Components read the state through signals: user(), role(), isLoggedIn(), mustChangePassword().
 */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/auth`;

  private readonly session = signal<StoredSession | null>(Auth.restore());
  private expiryTimer: ReturnType<typeof setTimeout> | undefined;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly role = computed(() => this.user()?.role ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly mustChangePassword = computed(() => this.user()?.mustChangePassword ?? false);

  constructor() {
    this.scheduleExpiry();
  }

  /**
   * True when a session exists and has not expired. An expired session is cleared here without navigating, so a
   * route guard can choose where to send the user.
   */
  hasValidSession(): boolean {
    const current = this.session();
    if (!current) {
      return false;
    }
    if (Auth.isExpired(current)) {
      this.clear();
      return false;
    }
    return true;
  }

  /** The token to send, or null. An expired token ends the session here, before the request is sent. */
  token(): string | null {
    const current = this.session();
    if (!current) {
      return null;
    }
    if (Auth.isExpired(current)) {
      this.logout('expired');
      return null;
    }
    return current.token;
  }

  login(request: LoginRequest): Observable<UserSummary> {
    return this.http.post<LoginResponse>(`${this.baseUrl}/login`, request).pipe(
      tap((response) => this.start(response)),
      map((response) => response.user),
    );
  }

  register(request: RegisterRequest): Observable<UserSummary> {
    return this.http.post<UserSummary>(`${this.baseUrl}/register`, request);
  }

  requestPasswordReset(request: RequestPasswordResetRequest): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/forgot-password`, request);
  }

  resetPassword(request: ResetPasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/reset-password`, request);
  }

  /** Replaces the password; the API returns a new token (mustChangePassword = false), which replaces the old one. */
  changePassword(request: ChangePasswordRequest): Observable<UserSummary> {
    return this.http.post<LoginResponse>(`${this.baseUrl}/change-password`, request).pipe(
      tap((response) => this.start(response)),
      map((response) => response.user),
    );
  }

  /** Reloads the signed-in user (name, photo) after a profile change. */
  refreshUser(): Observable<UserSummary> {
    return this.http.get<UserSummary>(`${this.baseUrl}/me`).pipe(
      tap((user) => {
        const current = this.session();
        if (current) {
          this.save({ ...current, user });
        }
      }),
    );
  }

  /**
   * Ends the session and opens the login page. After an expiry the login page explains why and returns the
   * user to the page they were on.
   */
  logout(reason: LogoutReason = 'signed-out'): void {
    const wasLoggedIn = this.session() !== null;
    this.clear();
    if (wasLoggedIn && reason === 'signed-out') {
      // The API removes the HttpOnly Hangfire cookie, which the app cannot delete; a failure changes nothing here.
      this.http.post<void>(`${this.baseUrl}/logout`, null).subscribe({ error: () => undefined });
    }
    if (!wasLoggedIn && reason === 'expired') {
      return;
    }

    const current = this.router.url;
    const queryParams: Record<string, string> = {};
    if (reason === 'expired') {
      queryParams['reason'] = 'expired';
      if (current && current !== '/' && !current.startsWith('/login')) {
        queryParams['returnUrl'] = current;
      }
    }
    void this.router.navigate(['/login'], { queryParams });
  }

  /** Where the signed-in user goes after login: the home page of their role (FR-04). */
  homeUrl(): string {
    return homeUrlFor(this.role());
  }

  // ------------------------------------------------------------------ private

  private start(response: LoginResponse): void {
    this.save({ token: response.token, expiresAt: response.expiresAt, user: response.user });
    this.scheduleExpiry();
  }

  private save(session: StoredSession): void {
    this.session.set(session);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Private mode or storage disabled: the session still works until the tab is closed.
    }
  }

  private clear(): void {
    clearTimeout(this.expiryTimer);
    this.expiryTimer = undefined;
    this.session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // nothing to remove
    }
  }

  /** Logs out automatically at the expiry time, even if the user makes no request (FR-03). */
  private scheduleExpiry(): void {
    clearTimeout(this.expiryTimer);
    const current = this.session();
    if (!current) {
      return;
    }
    const remaining = Date.parse(current.expiresAt) - Date.now();
    this.expiryTimer = setTimeout(
      () => this.logout('expired'),
      Math.min(Math.max(remaining, 0), MAX_TIMER_MS),
    );
  }

  private static isExpired(session: StoredSession): boolean {
    const expiresAt = Date.parse(session.expiresAt);
    return Number.isNaN(expiresAt) || expiresAt <= Date.now();
  }

  /** The saved session, if it is complete and still valid. */
  private static restore(): StoredSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const session = JSON.parse(raw) as StoredSession;
      if (!session?.token || !session.user || Auth.isExpired(session)) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }
}
