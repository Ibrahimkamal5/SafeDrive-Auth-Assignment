import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { ScoreRuleDto, UpdateScoreRuleRequest } from '../models/score-rule.models';

@Injectable({
  providedIn: 'root',
})
export class ScoreRulesApi {
  private readonly http = inject(HttpClient);

  private readonly baseUrl = `${environment.apiBaseUrl}/api/score-rules`;

  list(): Observable<ScoreRuleDto[]> {
    return this.http.get<ScoreRuleDto[]>(this.baseUrl);
  }

  update(id: number, request: UpdateScoreRuleRequest): Observable<ScoreRuleDto> {
    return this.http.put<ScoreRuleDto>(`${this.baseUrl}/${id}`, request);
  }
}
