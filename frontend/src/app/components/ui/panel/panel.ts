import { Component, input } from '@angular/core';

/**
 * A white card section with a title (#79). Put actions in [panel-actions] and a footer in [panel-footer].
 * Use [flush]="true" for a table that should touch the card edges.
 *
 *   <app-panel title="Recent trips" [flush]="true">
 *     <a panel-actions routerLink="/trips">View all</a>
 *     <table class="table sd-table">...</table>
 *     <app-pagination panel-footer ... />
 *   </app-panel>
 */
@Component({
  selector: 'app-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.css',
  host: { '[class.flush]': 'flush()' },
})
export class Panel {
  readonly title = input<string>();
  readonly subtitle = input<string>();
  readonly flush = input(false);
}
