import { Component, computed, input } from '@angular/core';

/**
 * A loading placeholder that keeps the layout steady while data arrives (#79).
 *
 *   <app-skeleton [rows]="5" />                  lines, for a list or a table
 *   <app-skeleton variant="cards" [rows]="4" />  a row of card placeholders
 */
@Component({
  selector: 'app-skeleton',
  templateUrl: './skeleton.html',
  styleUrl: './skeleton.css',
  host: { role: 'status', 'aria-label': 'Loading', '[class]': '"variant-" + variant()' },
})
export class Skeleton {
  readonly rows = input(4);
  readonly variant = input<'lines' | 'cards'>('lines');

  protected readonly items = computed(() =>
    Array.from({ length: Math.max(1, this.rows()) }, (_, i) => i),
  );
}
