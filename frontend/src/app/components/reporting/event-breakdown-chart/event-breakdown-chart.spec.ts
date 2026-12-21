import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventBreakdownChart } from './event-breakdown-chart';

describe('EventBreakdownChart', () => {
  let fixture: ComponentFixture<EventBreakdownChart>;
  let el: HTMLElement;

  async function render(events: { type: string; count: number }[]) {
    fixture.componentRef.setInput('events', events);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => {
    // jsdom has no canvas: the tests check the data and options given to Chart.js instead.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    TestBed.configureTestingModule({
      imports: [EventBreakdownChart],
    });
    fixture = TestBed.createComponent(EventBreakdownChart);
    el = fixture.nativeElement;
  });

  it('draws one horizontal bar per event type with readable names', async () => {
    await render([
      { type: 'Speeding', count: 5 },
      { type: 'PhoneUse', count: 2 },
    ]);
    const chart = fixture.componentInstance;
    expect(chart.chartData().labels).toEqual(['Speeding', 'Phone use']);
    expect(chart.chartData().datasets[0].data).toEqual([5, 2]);
    expect(chart.chartOptions()?.indexAxis).toBe('y');
    expect(el.querySelector('canvas')?.getAttribute('aria-label')).toBe(
      'Driving events by type, 7 in total',
    );
    expect(el.querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('shows a message instead of an empty chart when there are no events', async () => {
    await render([{ type: 'Speeding', count: 0 }]);
    expect(el.querySelector('canvas')).toBeNull();
    expect(el.textContent).toContain('No driving events in this period');
  });
});
