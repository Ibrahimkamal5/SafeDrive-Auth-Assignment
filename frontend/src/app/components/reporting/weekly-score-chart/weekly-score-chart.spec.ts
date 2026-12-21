import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ThemeService } from '../../../services/theme';
import { WeeklyScoreChart } from './weekly-score-chart';

describe('WeeklyScoreChart', () => {
  let fixture: ComponentFixture<WeeklyScoreChart>;
  let chart: WeeklyScoreChart;

  beforeEach(async () => {
    // jsdom has no canvas: the tests check the data and options given to Chart.js instead.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    TestBed.configureTestingModule({
      imports: [WeeklyScoreChart],
    });
    fixture = TestBed.createComponent(WeeklyScoreChart);
    fixture.componentRef.setInput('points', [
      { weekStart: '2026-12-06', score: 64.25 },
      { weekStart: '2026-12-13', score: null },
      { weekStart: '2026-12-20', score: 90 },
    ]);
    fixture.componentRef.setInput('seriesLabel', 'Driver score');
    chart = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('plots each week in order, keeps a missing week as a gap and labels weeks in UTC', () => {
    const data = chart.chartData();
    expect(data.labels).toEqual(['Dec 6', 'Dec 13', 'Dec 20']);
    expect(data.datasets[0].data).toEqual([64.25, null, 90]);
    expect(data.datasets[0].label).toBe('Driver score');
  });

  it('uses a fixed 0-100 axis and formats the tooltip like the rest of the app', () => {
    const options = chart.chartOptions()!;
    expect(options.scales?.['y']).toMatchObject({ min: 0, max: 100 });
    const label = options.plugins?.tooltip?.callbacks?.label as (item: unknown) => string;
    expect(label({ parsed: { y: 64.25 } })).toBe('Driver score: 64.3');
  });

  it('describes the chart for screen readers and lists the exact values', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('canvas')?.getAttribute('aria-label')).toBe(
      'Driver score by week, from 0 to 100',
    );
    expect(el.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(el.querySelector('tbody')?.textContent).toContain('No data');
  });

  it('switches colours with the theme', () => {
    const light = chart.chartData().datasets[0].borderColor;
    TestBed.inject(ThemeService).set('dark');
    expect(chart.chartData().datasets[0].borderColor).not.toBe(light);
  });
});
