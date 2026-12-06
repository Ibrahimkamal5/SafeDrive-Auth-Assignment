import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StatCard } from './stat-card';

describe('StatCard', () => {
  let fixture: ComponentFixture<StatCard>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(StatCard);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('label', 'Active drivers');
  });

  it('shows the label, the value and the hint', async () => {
    fixture.componentRef.setInput('value', 24);
    fixture.componentRef.setInput('hint', 'Trip in the last 30 days');
    await fixture.whenStable();
    expect(element.querySelector('.stat-label')?.textContent).toBe('Active drivers');
    expect(element.querySelector('.stat-value')?.textContent).toBe('24');
    expect(element.querySelector('.stat-hint')?.textContent).toContain('Trip in the last 30 days');
  });

  it('shows a dash when there is no value yet', async () => {
    await fixture.whenStable();
    expect(element.querySelector('.stat-value')?.textContent).toBe('—');
  });

  it('shows a loading placeholder instead of the value', async () => {
    fixture.componentRef.setInput('loading', true);
    await fixture.whenStable();
    expect(element.querySelector('.stat-value')).toBeNull();
    expect(element.querySelector('.stat-skeleton')).not.toBeNull();
  });

  it('colours a rising trend as good by default', async () => {
    fixture.componentRef.setInput('trend', '3.1');
    await fixture.whenStable();
    expect(element.querySelector('.trend')?.classList).toContain('trend-good');
  });

  it('colours a rising trend as bad when less is better', async () => {
    fixture.componentRef.setInput('trend', '1');
    fixture.componentRef.setInput('trendGood', false);
    await fixture.whenStable();
    expect(element.querySelector('.trend')?.classList).toContain('trend-bad');
  });

  it('shows the icon in its tone', async () => {
    fixture.componentRef.setInput('icon', 'drivers');
    fixture.componentRef.setInput('tone', 'success');
    await fixture.whenStable();
    expect(element.querySelector('.stat-icon')?.classList).toContain('tone-success');
  });
});
