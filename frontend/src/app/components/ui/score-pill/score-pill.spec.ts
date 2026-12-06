import { TestBed } from '@angular/core/testing';
import { ScorePill } from './score-pill';

describe('ScorePill', () => {
  async function render(score: number | null) {
    const fixture = TestBed.createComponent(ScorePill);
    fixture.componentRef.setInput('score', score);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('uses the risk thresholds for the colour', async () => {
    expect((await render(92)).classList).toContain('tone-success');
    expect((await render(80)).classList).toContain('tone-success');
    expect((await render(79.9)).classList).toContain('tone-warning');
    expect((await render(60)).classList).toContain('tone-warning');
    expect((await render(59.5)).classList).toContain('tone-danger');
  });

  it('shows one decimal at most and a readable label', async () => {
    const pill = await render(87.456);
    expect(pill.textContent?.trim()).toBe('87.5');
    expect(pill.getAttribute('aria-label')).toBe('Score 87.5');
  });

  it('shows a dash when there is no score', async () => {
    const pill = await render(null);
    expect(pill.textContent?.trim()).toBe('—');
    expect(pill.getAttribute('aria-label')).toBe('No score');
    expect(pill.classList).toContain('tone-neutral');
  });
});
