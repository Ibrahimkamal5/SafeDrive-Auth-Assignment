import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LiveEvent } from '../../models/live-event.models';
import { liveEvent } from '../../testing/fake-hub-connection';
import { LiveMap } from './live-map';

describe('LiveMap (FR-19)', () => {
  let fixture: ComponentFixture<LiveMap>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [LiveMap] }).compileComponents();
    fixture = TestBed.createComponent(LiveMap);
    element = fixture.nativeElement as HTMLElement;
  });

  async function show(events: LiveEvent[]): Promise<void> {
    fixture.componentRef.setInput('events', events);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const markers = () => element.querySelectorAll('path.live-marker');

  it('draws an OpenStreetMap map', async () => {
    await show([]);
    expect(element.querySelector('.leaflet-container')).not.toBeNull();
    expect(element.querySelector('.leaflet-control-attribution')?.textContent).toContain(
      'OpenStreetMap',
    );
  });

  it('adds one marker per event and a larger highlighted marker for high severity', async () => {
    await show([liveEvent(2, { severity: 'High', isHighSeverity: true }), liveEvent(1)]);
    expect(markers().length).toBe(2);
    expect(element.querySelectorAll('path.live-marker-high').length).toBe(1);
  });

  it('removes the markers of events that left the list', async () => {
    await show([liveEvent(2), liveEvent(1)]);
    await show([liveEvent(2)]);
    expect(markers().length).toBe(1);
    await show([]);
    expect(markers().length).toBe(0);
  });

  it('reports the event of a clicked marker', async () => {
    const selected: number[] = [];
    fixture.componentInstance.selected.subscribe((id) => selected.push(id));
    await show([liveEvent(5)]);
    markers()[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(selected).toEqual([5]);
  });
});
