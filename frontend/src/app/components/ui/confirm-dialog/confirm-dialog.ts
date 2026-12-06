import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { ConfirmService } from '../../../services/confirm';

/**
 * Shows the ConfirmService question as a modal dialog (#79). Placed once, in the root component.
 * The confirm button gets the focus; Escape or a click outside cancels.
 */
@Component({
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
  host: { '(document:keydown.escape)': 'onEscape()' },
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);
  private readonly confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmButton');

  constructor() {
    effect(() => this.confirmButton()?.nativeElement.focus());
  }

  protected onEscape(): void {
    if (this.confirm.pending()) {
      this.confirm.answer(false);
    }
  }
}
