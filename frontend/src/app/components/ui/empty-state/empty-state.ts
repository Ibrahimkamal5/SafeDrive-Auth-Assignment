import { Component, input } from '@angular/core';
import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

/**
 * What a list or panel shows when there is nothing in it, with an optional action (#79).
 *
 *   <app-empty-state icon="vehicles" title="No vehicles yet" message="Add the first vehicle of the fleet.">
 *     <button class="btn btn-primary">New vehicle</button>
 *   </app-empty-state>
 */
@Component({
  selector: 'app-empty-state',
  imports: [Icon],
  templateUrl: './empty-state.html',
  styleUrl: './empty-state.css',
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly message = input<string>();
  readonly icon = input<IconName>('inbox');
}
