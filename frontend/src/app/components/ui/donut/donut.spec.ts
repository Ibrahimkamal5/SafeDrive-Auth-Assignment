import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Donut } from './donut';

describe('Donut', () => {
  let fixture: ComponentFixture<Donut>;
  let element: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Donut);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('segments', [
      { label: 'Low', value: 15, tone: 'success' },
      { label: 'Medium', value: 6, tone: 'warning' },
      { label: 'High', value: 3, tone: 'danger' },
      { label: 'No data', value: 0, tone: 'neutral' },
    ]);
    fixture.componentRef.setInput('centerValue', '78.4');
    fixture.componentRef.setInput('centerLabel', 'fleet average');
    await fixture.whenStable();
  });

  it('draws one slice per non-empty segment and describes them', () => {
    expect(element.querySelectorAll('.slice').length).toBe(3);
    expect(element.querySelector('svg')?.getAttribute('aria-label')).toBe(
      'Low: 15, Medium: 6, High: 3, No data: 0',
    );
    expect(element.querySelector('.middle-value')?.textContent).toBe('78.4');
  });

  it('shows the hovered slice in the middle', async () => {
    element.querySelectorAll('.slice')[2]!.dispatchEvent(new Event('mouseenter'));
    await fixture.whenStable();
    expect(element.querySelector('.middle-value')?.textContent).toBe('3');
    expect(element.querySelector('.middle-label')?.textContent).toBe('High · 13%');
    element.querySelectorAll('.slice')[2]!.dispatchEvent(new Event('mouseleave'));
    await fixture.whenStable();
    expect(element.querySelector('.middle-label')?.textContent).toBe('fleet average');
  });
});
