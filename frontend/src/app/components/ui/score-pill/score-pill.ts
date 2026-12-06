import { Component, computed, input } from '@angular/core';
import { formatScore, scoreTone } from '../../../helpers/format';

/**
 * A trip or driver score in a coloured outline (FR-15 / FR-16), using the FR-17 thresholds:
 * 80 and above green, 60 to 79 amber, below 60 red, no score grey "—".
 *
 *   <app-score-pill [score]="trip.score" />
 */
@Component({
  selector: 'app-score-pill',
  template: `{{ text() }}`,
  styleUrl: './score-pill.css',
  host: {
    '[class]': '"tone-" + tone()',
    '[attr.aria-label]':
      'score() === null || score() === undefined ? "No score" : "Score " + text()',
    role: 'img',
  },
})
export class ScorePill {
  readonly score = input<number | null | undefined>(null);

  protected readonly text = computed(() => formatScore(this.score()));
  protected readonly tone = computed(() => scoreTone(this.score()));
}
