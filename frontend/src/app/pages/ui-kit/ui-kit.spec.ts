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
      'app-filter-tabs',
      'app-switch',
      'app-row-menu',
      'app-trend-chart',
      'app-donut',
      'app-gauge',
      'app-sparkline',
    ]) {
      expect(element.querySelector(selector), selector).toBeTruthy();
    }
    expect(element.querySelectorAll('.sd-table tbody tr').length).toBe(4);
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
    expect(element.querySelector('.sd-table tbody')).toBeNull();
  });

  it('filters the table and undoes a status change from the toast', async () => {
    const switches = () =>
      Array.from(element.querySelectorAll<HTMLButtonElement>('[role="switch"]'));
    switches()[0]!.click();
    await fixture.whenStable();
    expect(switches()[0]!.getAttribute('aria-checked')).toBe('false');
    TestBed.inject(ToastService).runAction(TestBed.inject(ToastService).toasts()[0]!.id);
    await fixture.whenStable();
    expect(switches()[0]!.getAttribute('aria-checked')).toBe('true');

    button('Deactivated').click();
    await fixture.whenStable();
    expect(element.querySelectorAll('.sd-table tbody tr').length).toBe(1);
  });
});
