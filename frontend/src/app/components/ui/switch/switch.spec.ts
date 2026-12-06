import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Switch } from './switch';

describe('Switch', () => {
  let fixture: ComponentFixture<Switch>;
  let element: HTMLElement;

  const button = () => element.querySelector<HTMLButtonElement>('[role="switch"]')!;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Switch);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('label', 'Active');
    await fixture.whenStable();
  });

  it('toggles on click and reports its state', async () => {
    expect(button().getAttribute('aria-checked')).toBe('false');
    button().click();
    await fixture.whenStable();
    expect(fixture.componentInstance.checked()).toBe(true);
    expect(button().getAttribute('aria-checked')).toBe('true');
    expect(element.querySelector('.switch-label')?.textContent).toBe('Active');
  });

  it('does nothing while disabled', async () => {
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();
    button().click();
    expect(fixture.componentInstance.checked()).toBe(false);
  });
});
