import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ScoreRulesApi } from './score-rules';
import { environment } from '../../environments/environment';
import { ScoreRuleDto, UpdateScoreRuleRequest } from '../models/score-rule.models';

describe('ScoreRulesApi', () => {
  let service: ScoreRulesApi;
  let httpMock: HttpTestingController;

  const baseUrl = `${environment.apiBaseUrl}/api/score-rules`;

  const rules: ScoreRuleDto[] = [
    {
      id: 1,
      eventType: 'Speeding',
      penaltyPoints: 10,
      isActive: true,
      updatedAt: '2026-12-19T10:00:00Z',
    },
  ];

  const updateRequest: UpdateScoreRuleRequest = {
    penaltyPoints: 15,
    isActive: false,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(ScoreRulesApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should get all score rules', () => {
    service.list().subscribe((result) => {
      expect(result).toEqual(rules);
    });

    const req = httpMock.expectOne(baseUrl);

    expect(req.request.method).toBe('GET');

    req.flush(rules);
  });

  it('should update a score rule', () => {
    const updatedRule: ScoreRuleDto = {
      ...rules[0],
      penaltyPoints: 15,
      isActive: false,
    };

    service.update(1, updateRequest).subscribe((result) => {
      expect(result).toEqual(updatedRule);
    });

    const req = httpMock.expectOne(`${baseUrl}/1`);

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(updateRequest);

    req.flush(updatedRule);
  });
});
