import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

/** A button inside the toast, such as "Undo". Clicking it runs the action and closes the toast. */
export interface ToastAction {
  label: string;
  run: () => void;
}

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  action?: ToastAction;
}

/** How long a toast stays on screen; errors stay longer so they can be read. */
export const TOAST_DURATION_MS: Readonly<Record<ToastKind, number>> = {
  success: 4000,
  info: 5000,
  error: 7000,
};

/**
 * Short messages after an action (#79): "Vehicle saved", "Could not delete the vehicle". The <app-toaster> in the app
 * shell shows them; any page or service calls:
 *
 *   private readonly toast = inject(ToastService);
 *   this.toast.success('Vehicle saved.');
 *   this.toast.error(apiErrorMessage(error));
 *   this.toast.success('Ibrahim Kamal is now a Safety Manager.', { label: 'Undo', run: () => this.undoRole() });
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly items = signal<readonly Toast[]>([]);

  /** Toasts on screen, oldest first. */
  readonly toasts = this.items.asReadonly();

  success(message: string, action?: ToastAction): number {
    return this.show('success', message, action);
  }

  error(message: string, action?: ToastAction): number {
    return this.show('error', message, action);
  }

  info(message: string, action?: ToastAction): number {
    return this.show('info', message, action);
  }

  /** Runs the toast's action, then closes it. */
  runAction(id: number): void {
    const toast = this.items().find((t) => t.id === id);
    this.dismiss(id);
    toast?.action?.run();
  }

  dismiss(id: number): void {
    this.items.update((list) => list.filter((t) => t.id !== id));
  }

  private show(kind: ToastKind, message: string, action?: ToastAction): number {
    const id = this.nextId++;
    // At most four at a time: the oldest makes room.
    this.items.update((list) => [...list, { id, kind, message, action }].slice(-4));
    // A toast with an action stays a little longer, so there is time to click it.
    setTimeout(() => this.dismiss(id), TOAST_DURATION_MS[kind] + (action ? 3000 : 0));
    return id;
  }
}
