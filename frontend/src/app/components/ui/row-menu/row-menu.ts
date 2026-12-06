import { Component, ElementRef, inject, input, output, signal } from '@angular/core';
import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

/** One action in the menu. `danger` shows it in red, for delete or deactivate. */
export interface RowMenuItem {
  id: string;
  label: string;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
}

/**
 * The "…" button at the end of a table row, with the row's actions (#79).
 *
 *   <app-row-menu [items]="actions" label="Actions for Omar Khalil" (select)="onAction(user, $event)" />
 */
@Component({
  selector: 'app-row-menu',
  imports: [Icon],
  templateUrl: './row-menu.html',
  styleUrl: './row-menu.css',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class RowMenu {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly items = input.required<readonly RowMenuItem[]>();
  /** Accessible name of the button, naming the row. */
  readonly label = input('Actions');
  /** The id of the chosen item. */
  readonly select = output<string>();

  protected readonly open = signal(false);

  protected toggle(): void {
    this.open.update((v) => !v);
  }

  protected choose(item: RowMenuItem): void {
    if (!item.disabled) {
      this.open.set(false);
      this.select.emit(item.id);
    }
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
