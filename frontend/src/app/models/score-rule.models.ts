export interface ScoreRuleDto {
  id: number;
  eventType: string;
  penaltyPoints: number;
  isActive: boolean;
  updatedAt: string;
}

export interface UpdateScoreRuleRequest {
  penaltyPoints: number;
  isActive: boolean;
}
