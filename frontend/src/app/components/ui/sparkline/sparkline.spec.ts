import { TestBed } from '@angular/core/testing';
import { Sparkline } from './sparkline';

describe('Sparkline', () => {
  it('draws the values and names the start and end', async () => {
    const fixture = TestBed.createComponent(Sparkline);
    fixture.componentRef.setInput('values', [54.2, 55, 57.1, 59.6]);
    fixture.componentRef.setInput('label', 'Score trend');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.line')?.getAttribute('d')?.match(/[ML]/g)?.length).toBe(4);
    expect(element.querySelector('.end')).toBeTruthy();
    expect(element.querySelector('svg')?.getAttribute('aria-label')).toBe(
      'Score trend: from 54.2 to 59.6',
    );
  });

  it('says when there is no data', async () => {
    const fixture = TestBed.createComponent(Sparkline);
    fixture.componentRef.setInput('values', []);
    await fixture.whenStable();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('svg')?.getAttribute('aria-label'),
    ).toBe('Trend: no data');
  });
});
