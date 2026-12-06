import { Component, DestroyRef, inject, input, model, output } from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * A search field for the server-side lists (#79). It waits until typing pauses before asking for results, so the
 * API is not called on every key press. Enter searches at once; the clear button resets.
 *
 *   <app-search-box placeholder="Search by name or e-mail" (search)="query.set($event)" />
 */
@Component({
  selector: 'app-search-box',
  imports: [Icon],
  templateUrl: './search-box.html',
  styleUrl: './search-box.css',
})
export class SearchBox {
  readonly placeholder = input('Search…');
  readonly label = input('Search');
  /** Milliseconds to wait after the last key press. */
  readonly debounce = input(300);
  readonly value = model('');
  readonly search = output<string>();

  private timer: ReturnType<typeof setTimeout> | undefined;
  private lastEmitted = '';

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected onInput(event: Event): void {
    this.value.set((event.target as HTMLInputElement).value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.emit(), this.debounce());
  }

  protected submit(event: Event): void {
    event.preventDefault();
    clearTimeout(this.timer);
    this.emit();
  }

  protected clear(): void {
    clearTimeout(this.timer);
    this.value.set('');
    this.emit();
  }

  private emit(): void {
    const term = this.value().trim();
    if (term !== this.lastEmitted) {
      this.lastEmitted = term;
      this.search.emit(term);
    }
  }
}
