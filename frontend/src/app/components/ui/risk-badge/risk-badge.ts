import { Component, computed, input } from '@angular/core';
import { riskTone } from '../../../helpers/format';
import { Badge } from '../badge/badge';

/**
 * A driver's risk level (FR-17): Low (green), Medium (amber), High (red) or "No data" (grey).
 * Accepts the API value as it comes: "Low", "Medium", "High", "No data", "NoData" or null.
 *
 *   <app-risk-badge [level]="driver.riskLevel" />
 */
@Component({
  selector: 'app-risk-badge',
  imports: [Badge],
  template: `<app-badge [tone]="tone()" [dot]="true">{{ label() }}</app-badge>`,
})
export class RiskBadge {
  readonly level = input<string | null | undefined>(null);

  protected readonly tone = computed(() => riskTone(this.level()));
  protected readonly label = computed(() => {
    const level = this.level();
    return level === 'Low' || level === 'Medium' || level === 'High' ? level : 'No data';
  });
}
