import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { PagedResult } from '../models/api.models';
import { CreateUserRequest, Role, UserDto, UserQuery } from '../models/user.models';

/** Account management for the Admin (FR-01, FR-02, FR-06). */
@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/users`;

  /** GET /api/users. Empty values are left out, so the API applies its defaults. */
  list(query: UserQuery = {}): Observable<PagedResult<UserDto>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      const text = typeof value === 'string' ? value.trim() : value;
      if (text !== undefined && text !== null && text !== '') {
        params = params.set(key, String(text));
      }
    }
    return this.http.get<PagedResult<UserDto>>(this.baseUrl, { params });
  }

  /** POST /api/users: a new account with a temporary password the user changes at first login. */
  create(request: CreateUserRequest): Observable<UserDto> {
    return this.http.post<UserDto>(this.baseUrl, request);
  }

  /** PUT /api/users/{id}/role. The user gets the new role at their next sign-in. */
  changeRole(id: number, role: Role): Observable<UserDto> {
    return this.http.put<UserDto>(`${this.baseUrl}/${id}/role`, { role });
  }

  /** PUT /api/users/{id}/status: false deactivates the account, true reactivates it. */
  changeStatus(id: number, isActive: boolean): Observable<UserDto> {
    return this.http.put<UserDto>(`${this.baseUrl}/${id}/status`, { isActive });
  }

  /** POST /api/users/{id}/unlock: unlocks an account locked after failed sign-ins. */
  unlock(id: number): Observable<UserDto> {
    return this.http.post<UserDto>(`${this.baseUrl}/${id}/unlock`, null);
  }
}
