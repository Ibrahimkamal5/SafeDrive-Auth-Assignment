import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Gauge } from './gauge';

describe('Gauge', () => {
  let fixture: ComponentFixture<Gauge>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(Gauge);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('label', '30-day score');
  });

  it('fills the arc in proportion to the value', async () => {
    fixture.componentRef.setInput('value', 50);
    await fixture.whenStable();
    const dash = element
      .querySelector<SVGPathElement>('.fill')!
      .style.strokeDasharray.split(/[ ,]+/)
      .map(Number);
    expect(dash[0]! / dash[1]!).toBeCloseTo(0.5, 2);
    expect(element.querySelector('.value')?.textContent).toBe('50');
    expect(element.querySelector('svg')?.getAttribute('aria-label')).toBe(
      '30-day score: 50 out of 100',
    );
  });

  it('shows a dash and an empty arc without data', async () => {
    fixture.componentRef.setInput('value', null);
    await fixture.whenStable();
    expect(element.querySelector('.value')?.textContent).toBe('—');
    expect(element.querySelector('svg')?.getAttribute('aria-label')).toBe('30-day score: no data');
  });
});
