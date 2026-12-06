import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastService } from '../../../services/toast';
import { Toaster } from './toaster';

describe('Toaster', () => {
  let fixture: ComponentFixture<Toaster>;
  let element: HTMLElement;
  let toasts: ToastService;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Toaster);
    element = fixture.nativeElement as HTMLElement;
    toasts = TestBed.inject(ToastService);
    await fixture.whenStable();
  });

  it('shows each toast, errors as alerts', async () => {
    toasts.success('Vehicle saved.');
    toasts.error('Could not delete the vehicle.');
    await fixture.whenStable();
    const items = Array.from(element.querySelectorAll('.sd-toast'));
    expect(items.map((t) => t.textContent?.trim())).toEqual([
      'Vehicle saved.',
      'Could not delete the vehicle.',
    ]);
    expect(items[0]!.getAttribute('role')).toBe('status');
    expect(items[1]!.getAttribute('role')).toBe('alert');
  });

  it('dismisses a toast with its close button', async () => {
    toasts.info('Saved.');
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('.toast-close')!.click();
    expect(toasts.toasts()).toEqual([]);
  });

  it('shows the action button and runs it', async () => {
    const undo = vi.fn();
    toasts.success('Role changed.', { label: 'Undo', run: undo });
    await fixture.whenStable();
    const button = element.querySelector<HTMLButtonElement>('.toast-action')!;
    expect(button.textContent?.trim()).toBe('Undo');
    button.click();
    expect(undo).toHaveBeenCalled();
    expect(toasts.toasts()).toEqual([]);
  });
});
