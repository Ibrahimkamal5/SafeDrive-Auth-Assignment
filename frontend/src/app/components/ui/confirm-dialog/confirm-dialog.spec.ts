import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmService } from '../../../services/confirm';
import { ConfirmDialog } from './confirm-dialog';

describe('ConfirmDialog', () => {
  let fixture: ComponentFixture<ConfirmDialog>;
  let element: HTMLElement;
  let confirm: ConfirmService;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ConfirmDialog);
    element = fixture.nativeElement as HTMLElement;
    confirm = TestBed.inject(ConfirmService);
    await fixture.whenStable();
  });

  /** Asks a question and waits until it is on screen. Wrapped so the answer promise is not awaited here. */
  async function ask(tone: 'primary' | 'danger' = 'danger'): Promise<{ answer: Promise<boolean> }> {
    const answer = confirm.ask({
      title: 'Delete vehicle JO-1234?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
      tone,
    });
    await fixture.whenStable();
    return { answer };
  }

  it('shows nothing until a question is asked', () => {
    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('shows the question, focuses the confirm button and resolves true', async () => {
    const { answer } = await ask();
    expect(element.querySelector('h2')?.textContent).toContain('Delete vehicle JO-1234?');
    expect(element.querySelector('#confirm-message')?.textContent).toContain(
      'This cannot be undone.',
    );
    const button = element.querySelector<HTMLButtonElement>('.btn-danger')!;
    expect(button.textContent?.trim()).toBe('Delete');
    expect(document.activeElement).toBe(button);
    button.click();
    await expect(answer).resolves.toBe(true);
  });

  it('cancels with the cancel button, a click outside or Escape', async () => {
    let { answer } = await ask('primary');
    element.querySelector<HTMLButtonElement>('.btn-light-outline')!.click();
    await expect(answer).resolves.toBe(false);

    ({ answer } = await ask());
    element.querySelector<HTMLElement>('.backdrop')!.click();
    await expect(answer).resolves.toBe(false);

    ({ answer } = await ask());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await expect(answer).resolves.toBe(false);
  });
});
