import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { SearchResult } from '../models/shell.models';

/** Shortest text the API searches for (docs/API-CONTRACT.md). */
export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;

/** Top-bar search (#81, #82): drivers, trips and vehicles, filtered by the caller's role on the server. */
@Injectable({ providedIn: 'root' })
export class SearchApi {
  private readonly http = inject(HttpClient);

  search(text: string): Observable<SearchResult> {
    return this.http.get<SearchResult>(`${environment.apiBaseUrl}/api/search`, {
      params: new HttpParams().set('q', text.trim()),
    });
  }
}
