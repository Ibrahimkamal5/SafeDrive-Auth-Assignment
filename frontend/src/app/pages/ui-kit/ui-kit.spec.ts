import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toast';
import { UiKit } from './ui-kit';

describe('UiKit', () => {
  let fixture: ComponentFixture<UiKit>;
  let element: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(UiKit);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  const button = (text: string) =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes(text),
    )!;

  it('shows every shared component', () => {
    for (const selector of [
      'app-page-header',
      'app-stat-card',
      'app-badge',
      'app-risk-badge',
      'app-score-pill',
      'app-avatar',
      'app-search-box',
      'app-pagination',
      'app-empty-state',
      'app-icon',
    ]) {
      expect(element.querySelector(selector), selector).toBeTruthy();
    }
    expect(element.querySelectorAll('tbody tr').length).toBe(4);
  });

  it('opens a toast and the confirm dialog', () => {
    button('Success toast').click();
    expect(TestBed.inject(ToastService).toasts()[0]?.message).toBe('Vehicle saved.');
    button('Confirm dialog').click();
    expect(TestBed.inject(ConfirmService).pending()?.confirmLabel).toBe('Deactivate');
  });

  it('switches the cards and the table to their loading state', async () => {
    button('Show loading').click();
    await fixture.whenStable();
    expect(element.querySelector('app-skeleton')).toBeTruthy();
    expect(element.querySelector('tbody')).toBeNull();
  });
});
