import { TestBed } from '@angular/core/testing';
import { ConfirmService } from './confirm';

describe('ConfirmService', () => {
  let service: ConfirmService;

  beforeEach(() => (service = TestBed.inject(ConfirmService)));

  it('resolves with the answer and closes', async () => {
    const answer = service.ask({
      title: 'Delete vehicle?',
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    expect(service.pending()?.title).toBe('Delete vehicle?');
    expect(service.pending()?.tone).toBe('danger');
    service.answer(true);
    await expect(answer).resolves.toBe(true);
    expect(service.pending()).toBeNull();
  });

  it('fills in default labels', () => {
    void service.ask({ title: 'Continue?' });
    expect(service.pending()?.confirmLabel).toBe('Confirm');
    expect(service.pending()?.cancelLabel).toBe('Cancel');
    expect(service.pending()?.tone).toBe('primary');
  });

  it('cancels an open question when a new one is asked', async () => {
    const first = service.ask({ title: 'First?' });
    void service.ask({ title: 'Second?' });
    await expect(first).resolves.toBe(false);
    expect(service.pending()?.title).toBe('Second?');
  });
});
