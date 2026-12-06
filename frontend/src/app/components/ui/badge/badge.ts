import { Component, input } from '@angular/core';
import { Tone } from '../../../helpers/format';

/**
 * A small status label (#79): roles, account status, review status, job state.
 *
 *   <app-badge tone="success">Active</app-badge>
 *   <app-badge tone="danger" [dot]="true">Locked</app-badge>
 */
@Component({
  selector: 'app-badge',
  template: `@if (dot()) {
      <span class="dot" aria-hidden="true"></span>
    }
    <ng-content />`,
  styleUrl: './badge.css',
  host: { '[class]': '"tone-" + tone()' },
})
export class Badge {
  readonly tone = input<Tone>('neutral');
  readonly dot = input(false);
}
