import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DrivingEventDto } from '../../models/driving-event.models';
import { TripMap } from './trip-map';

function tripEvent(id: number, overrides: Partial<DrivingEventDto> = {}): DrivingEventDto {
  return {
    id,
    tripId: 41,
    driverId: 4,
    type: 'Speeding',
    severity: 'Low',
    speedKmh: 90,
    latitude: 31.95 + id / 1000,
    longitude: 35.91 + id / 1000,
    occurredAt: '2026-12-06T10:00:00Z',
    reviewStatus: 'New',
    disputeReason: null,
    disputedAt: null,
    reviewNote: null,
    reviewedById: null,
    reviewedByName: null,
    reviewedAt: null,
    ...overrides,
  };
}

describe('TripMap (FR-14)', () => {
  let fixture: ComponentFixture<TripMap>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TripMap] }).compileComponents();
    fixture = TestBed.createComponent(TripMap);
    element = fixture.nativeElement as HTMLElement;
  });

  async function show(events: DrivingEventDto[]): Promise<void> {
    fixture.componentRef.setInput('events', events);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('draws an OpenStreetMap map', async () => {
    await show([]);
    expect(element.querySelector('.leaflet-container')).not.toBeNull();
    expect(element.querySelector('.leaflet-control-attribution')?.textContent).toContain(
      'OpenStreetMap',
    );
  });

  it('adds one marker per event and a route line between them', async () => {
    await show([tripEvent(1), tripEvent(2), tripEvent(3)]);
    expect(element.querySelectorAll('path.trip-marker').length).toBe(3);
    expect(element.querySelectorAll('path.trip-route').length).toBe(1);
  });

  it('draws no route for a single event', async () => {
    await show([tripEvent(1)]);
    expect(element.querySelectorAll('path.trip-marker').length).toBe(1);
    expect(element.querySelector('path.trip-route')).toBeNull();
  });

  it('fades a dismissed event', async () => {
    await show([tripEvent(1), tripEvent(2, { reviewStatus: 'Dismissed' })]);
    expect(element.querySelectorAll('path.trip-marker-dismissed').length).toBe(1);
  });

  it('selects an event when its marker is clicked', async () => {
    const picked: number[] = [];
    fixture.componentInstance.selected.subscribe((id) => picked.push(id));
    await show([tripEvent(7)]);
    element
      .querySelector('path.trip-marker')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(picked).toEqual([7]);
  });
});
