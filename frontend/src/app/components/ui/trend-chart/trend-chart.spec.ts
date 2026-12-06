import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TrendChart } from './trend-chart';

const POINTS = [
  { label: 'Nov 3', value: 74 },
  { label: 'Nov 10', value: 76.5 },
  { label: 'Nov 17', value: null },
  { label: 'Nov 24', value: 78 },
];

describe('TrendChart', () => {
  let fixture: ComponentFixture<TrendChart>;
  let element: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(TrendChart);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('points', POINTS);
    fixture.componentRef.setInput('seriesLabel', 'Fleet score');
    fixture.componentRef.setInput('min', 40);
    fixture.componentRef.setInput('max', 100);
    fixture.componentRef.setInput('threshold', 60);
    fixture.componentRef.setInput('thresholdLabel', 'High-risk threshold');
    await fixture.whenStable();
  });

  it('draws the line with a gap for the missing week, and the threshold', () => {
    const d = element.querySelector('.line')?.getAttribute('d') ?? '';
    expect(d.match(/M/g)?.length).toBe(2);
    expect(element.querySelector('.threshold')).toBeTruthy();
    expect(element.querySelector('.threshold-note')?.textContent).toContain(
      'High-risk threshold (60)',
    );
  });

  it('labels the y axis with even steps inside the fixed range', () => {
    const ticks = Array.from(element.querySelectorAll('.y-label')).map((t) =>
      Number(t.textContent),
    );
    expect(ticks[0]).toBe(40);
    expect(ticks.at(-1)).toBe(100);
  });

  it('gives screen readers the numbers as a table', () => {
    const rows = Array.from(element.querySelectorAll('tbody tr')).map((r) => r.textContent?.trim());
    expect(rows).toEqual(['Nov 374', 'Nov 1076.5', 'Nov 17No data', 'Nov 2478']);
  });

  it('shows a tooltip for the point under the mouse', async () => {
    const svg = element.querySelector('svg')!;
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 240 }) as DOMRect;
    svg.dispatchEvent(new MouseEvent('mousemove', { clientX: 590 }));
    await fixture.whenStable();
    expect(element.querySelector('.tooltip')?.textContent).toContain('Nov 24');
    expect(element.querySelector('.tooltip')?.textContent).toContain('Fleet score · 78');
    svg.dispatchEvent(new MouseEvent('mouseleave'));
    await fixture.whenStable();
    expect(element.querySelector('.tooltip')).toBeNull();
  });

  it('can draw bars from zero', async () => {
    fixture.componentRef.setInput('type', 'bar');
    fixture.componentRef.setInput('min', undefined);
    fixture.componentRef.setInput('max', undefined);
    fixture.componentRef.setInput('threshold', undefined);
    await fixture.whenStable();
    expect(element.querySelectorAll('.bar').length).toBe(3);
    expect(Number(element.querySelector('.y-label')?.textContent)).toBe(0);
  });
});
