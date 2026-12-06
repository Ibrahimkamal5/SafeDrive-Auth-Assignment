import { TestBed } from '@angular/core/testing';
import { TOAST_DURATION_MS, ToastService } from './toast';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(ToastService);
  });

  afterEach(() => vi.useRealTimers());

  it('shows a toast and removes it after its time', () => {
    service.success('Vehicle saved.');
    expect(service.toasts().map((t) => [t.kind, t.message])).toEqual([
      ['success', 'Vehicle saved.'],
    ]);
    vi.advanceTimersByTime(TOAST_DURATION_MS.success);
    expect(service.toasts()).toEqual([]);
  });

  it('keeps errors on screen longer', () => {
    service.error('Could not save.');
    vi.advanceTimersByTime(TOAST_DURATION_MS.success);
    expect(service.toasts().length).toBe(1);
    vi.advanceTimersByTime(TOAST_DURATION_MS.error - TOAST_DURATION_MS.success);
    expect(service.toasts().length).toBe(0);
  });

  it('can be dismissed early', () => {
    const id = service.info('Saved as draft.');
    service.dismiss(id);
    expect(service.toasts()).toEqual([]);
  });

  it('keeps at most four toasts', () => {
    for (let i = 1; i <= 6; i++) {
      service.info(`Message ${i}`);
    }
    expect(service.toasts().map((t) => t.message)).toEqual([
      'Message 3',
      'Message 4',
      'Message 5',
      'Message 6',
    ]);
  });

  it('runs the action once and closes the toast', () => {
    const undo = vi.fn();
    const id = service.success('Ibrahim Kamal is now a Safety Manager.', {
      label: 'Undo',
      run: undo,
    });
    expect(service.toasts()[0]?.action?.label).toBe('Undo');
    service.runAction(id);
    service.runAction(id);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(service.toasts()).toEqual([]);
  });
});
