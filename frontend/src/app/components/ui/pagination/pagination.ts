import { Component, computed, input, output } from '@angular/core';
import { Icon } from '../icon/icon';

/** A page button, or a gap ("…") between page numbers. */
type PageItem = { kind: 'page'; page: number } | { kind: 'gap'; key: string };

/**
 * Pager for the server-side lists (FR-09, FR-13): "Showing 11–20 of 57" and page buttons.
 * Bind the PagedResult fields and load the page it asks for.
 *
 *   <app-pagination [page]="result.page" [pageSize]="result.pageSize" [totalCount]="result.totalCount"
 *                   [totalPages]="result.totalPages" (pageChange)="load($event)" />
 */
@Component({
  selector: 'app-pagination',
  imports: [Icon],
  templateUrl: './pagination.html',
  styleUrl: './pagination.css',
})
export class Pagination {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly totalCount = input.required<number>();
  readonly totalPages = input.required<number>();
  /** What is being counted, for the summary: "Showing 1–10 of 27 users". */
  readonly noun = input('results');
  readonly pageChange = output<number>();

  protected readonly first = computed(() =>
    this.totalCount() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1,
  );
  protected readonly last = computed(() =>
    Math.min(this.page() * this.pageSize(), this.totalCount()),
  );

  /** Always the first and last page, the current page and one page on each side; gaps for the rest. */
  protected readonly items = computed<PageItem[]>(() => {
    const total = this.totalPages();
    const current = this.page();
    const pages = new Set([1, total, current - 1, current, current + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
    const items: PageItem[] = [];
    sorted.forEach((page, index) => {
      if (index > 0 && page - sorted[index - 1]! > 1) {
        items.push({ kind: 'gap', key: `gap-${page}` });
      }
      items.push({ kind: 'page', page });
    });
    return items;
  });

  protected go(page: number): void {
    if (page >= 1 && page <= this.totalPages() && page !== this.page()) {
      this.pageChange.emit(page);
    }
  }
}
