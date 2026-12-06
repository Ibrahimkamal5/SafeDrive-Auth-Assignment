import { TestBed } from '@angular/core/testing';
import { RiskBadge } from './risk-badge';

describe('RiskBadge', () => {
  async function render(level: string | null) {
    const fixture = TestBed.createComponent(RiskBadge);
    fixture.componentRef.setInput('level', level);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector('app-badge')!;
  }

  it('colours each risk level', async () => {
    expect((await render('Low')).classList).toContain('tone-success');
    expect((await render('Medium')).classList).toContain('tone-warning');
    expect((await render('High')).classList).toContain('tone-danger');
  });

  it('shows "No data" for a driver without a score', async () => {
    for (const value of [null, 'No data', 'NoData']) {
      const badge = await render(value);
      expect(badge.textContent?.trim()).toBe('No data');
      expect(badge.classList).toContain('tone-neutral');
    }
  });
});
