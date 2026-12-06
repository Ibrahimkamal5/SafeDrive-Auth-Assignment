import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Text of the confirm button. Default "Confirm". */
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" makes the confirm button red, for deleting or deactivating. */
  tone?: 'primary' | 'danger';
}

interface PendingConfirm extends Required<Omit<ConfirmOptions, 'message'>> {
  message?: string;
  resolve: (confirmed: boolean) => void;
}

/**
 * Asks the user to confirm an action that is hard to undo (#79). The <app-confirm-dialog> in the app shell shows it.
 *
 *   private readonly confirm = inject(ConfirmService);
 *   if (await this.confirm.ask({ title: 'Delete vehicle JO-1234?', confirmLabel: 'Delete', tone: 'danger' })) { ... }
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly current = signal<PendingConfirm | null>(null);

  /** The question on screen, if any. */
  readonly pending = this.current.asReadonly();

  ask(options: ConfirmOptions): Promise<boolean> {
    // A new question replaces one still open; the old one counts as cancelled.
    this.current()?.resolve(false);
    return new Promise<boolean>((resolve) => {
      this.current.set({
        title: options.title,
        message: options.message,
        confirmLabel: options.confirmLabel ?? 'Confirm',
        cancelLabel: options.cancelLabel ?? 'Cancel',
        tone: options.tone ?? 'primary',
        resolve,
      });
    });
  }

  answer(confirmed: boolean): void {
    const pending = this.current();
    if (pending) {
      this.current.set(null);
      pending.resolve(confirmed);
    }
  }
}
