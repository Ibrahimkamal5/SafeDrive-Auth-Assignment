import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FilterTabs } from './filter-tabs';

describe('FilterTabs', () => {
  let fixture: ComponentFixture<FilterTabs>;
  let element: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(FilterTabs);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('tabs', [
      { value: 'all', label: 'All', count: 27 },
      { value: 'Driver', label: 'Drivers', count: 24 },
      { value: 'inactive', label: 'Deactivated' },
    ]);
    fixture.componentRef.setInput('value', 'all');
    await fixture.whenStable();
  });

  const buttons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.tab'));

  it('shows each tab with its count and marks the current one', () => {
    expect(buttons().map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'All 27',
      'Drivers 24',
      'Deactivated',
    ]);
    expect(buttons()[0]!.getAttribute('aria-pressed')).toBe('true');
  });

  it('selects a tab on click', async () => {
    buttons()[1]!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toBe('Driver');
    expect(buttons()[1]!.classList).toContain('active');
  });
});
