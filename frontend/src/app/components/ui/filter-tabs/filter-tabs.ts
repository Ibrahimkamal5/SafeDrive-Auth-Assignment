import { Component, input, model } from '@angular/core';

/** One filter choice; `count` is shown next to the label when given. */
export interface FilterTab<T extends string = string> {
  value: T;
  label: string;
  count?: number | null;
}

/**
 * A row of filter buttons with counts above a list (#79): "All 27 · Admins 1 · Drivers 24".
 *
 *   <app-filter-tabs label="Filter users by role" [tabs]="roleTabs()" [(value)]="role" />
 */
@Component({
  selector: 'app-filter-tabs',
  templateUrl: './filter-tabs.html',
  styleUrl: './filter-tabs.css',
})
export class FilterTabs {
  readonly tabs = input.required<readonly FilterTab[]>();
  readonly value = model<string>('');
  /** Read by screen readers for the whole group. */
  readonly label = input('Filter');
}
