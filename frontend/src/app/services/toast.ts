import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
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
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly items = signal<readonly Toast[]>([]);

  /** Toasts on screen, oldest first. */
  readonly toasts = this.items.asReadonly();

  success(message: string): number {
    return this.show('success', message);
  }

  error(message: string): number {
    return this.show('error', message);
  }

  info(message: string): number {
    return this.show('info', message);
  }

  dismiss(id: number): void {
    this.items.update((list) => list.filter((t) => t.id !== id));
  }

  private show(kind: ToastKind, message: string): number {
    const id = this.nextId++;
    // At most four at a time: the oldest makes room.
    this.items.update((list) => [...list, { id, kind, message }].slice(-4));
    setTimeout(() => this.dismiss(id), TOAST_DURATION_MS[kind]);
    return id;
  }
}
