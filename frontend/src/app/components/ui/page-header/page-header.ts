import { Component, input } from '@angular/core';

/**
 * The heading of every page (#79): title, optional subtitle, and the page's main actions on the right.
 *
 *   <app-page-header title="Vehicles" subtitle="Every vehicle in the fleet">
 *     <button class="btn btn-primary">New vehicle</button>
 *   </app-page-header>
 */
@Component({
  selector: 'app-page-header',
  templateUrl: './page-header.html',
  styleUrl: './page-header.css',
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
