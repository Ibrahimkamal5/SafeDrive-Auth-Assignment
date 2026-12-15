
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { Events } from './events';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { EventsApi } from '../../services/events';
import { ToastService } from '../../services/toast';
import type { DrivingEventDto } from '../../models/driving-event.models';

const sampleEvent: DrivingEventDto = {
  id: 12,
  tripId: 5,
  driverId: 3,
  type: 'Speeding',
  severity: 'High',
  speedKmh: 110,
  latitude: 32.55,
  longitude: 35.85,
  occurredAt: new Date().toISOString(),
  reviewStatus: 'New',
  disputeReason: null,
  disputedAt: null,
  reviewNote: null,
  reviewedById: null,
  reviewedByName: null,
  reviewedAt: null,
};

describe('Events', () => {
  let fixture: ComponentFixture<Events>;
  let component: any;

  let api: {
    getEvents: ReturnType<typeof vi.fn<EventsApi['getEvents']>>;
    markReviewed: ReturnType<typeof vi.fn<EventsApi['markReviewed']>>;
    submitDispute: ReturnType<typeof vi.fn<EventsApi['submitDispute']>>;
    acceptDispute: ReturnType<typeof vi.fn<EventsApi['acceptDispute']>>;
    dismissDispute: ReturnType<typeof vi.fn<EventsApi['dismissDispute']>>;
  };

  let confirm: {
    ask: ReturnType<typeof vi.fn<ConfirmService['ask']>>;
  };

  let toast: {
    success: ReturnType<typeof vi.fn<ToastService['success']>>;
    error: ReturnType<typeof vi.fn<ToastService['error']>>;
    info: ReturnType<typeof vi.fn<ToastService['info']>>;
  };

  let currentRole: ReturnType<typeof signal<string | null>>;

  const pageResult = {
    items: [sampleEvent],
    page: 1,
    pageSize: 10,
    totalCount: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };

  async function createComponent(role: string): Promise<void> {
    currentRole = signal<string | null>(role);

    api = {
      getEvents: vi.fn<EventsApi['getEvents']>(),
      markReviewed: vi.fn<EventsApi['markReviewed']>(),
      submitDispute: vi.fn<EventsApi['submitDispute']>(),
      acceptDispute: vi.fn<EventsApi['acceptDispute']>(),
      dismissDispute: vi.fn<EventsApi['dismissDispute']>(),
    };

    confirm = {
      ask: vi.fn<ConfirmService['ask']>(),
    };

    toast = {
      success: vi.fn<ToastService['success']>(),
      error: vi.fn<ToastService['error']>(),
      info: vi.fn<ToastService['info']>(),
    };

    api.getEvents.mockReturnValue(of(pageResult));
    api.markReviewed.mockReturnValue(of(sampleEvent));
    api.submitDispute.mockReturnValue(of(sampleEvent));
    api.acceptDispute.mockReturnValue(of(sampleEvent));
    api.dismissDispute.mockReturnValue(of(sampleEvent));

    confirm.ask.mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [Events],
      providers: [
        { provide: EventsApi, useValue: api },
        {
          provide: Auth,
          useValue: {
            role: currentRole,
          },
        },
        { provide: ConfirmService, useValue: confirm },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Events);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('should create the events page', async () => {
    await createComponent('Driver');

    expect(component).toBeTruthy();
  });

  it('should load events when the page is opened', async () => {
    await createComponent('Driver');

    expect(api.getEvents).toHaveBeenCalled();
    expect(component['events']()).toEqual([sampleEvent]);
    expect(component.state()).toBe('ready');
  });

  it('should request the first page with the configured page size', async () => {
    await createComponent('Driver');

    expect(api.getEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        pageSize: 10,
        sortBy: 'occurredAt',
        sortDirection: 'asc',
      }),
    );
  });

  it('should show the dispute action to a driver for an eligible event', async () => {
    await createComponent('Driver');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];

    expect(
      buttons.some((button) => button.textContent?.includes('Dispute')),
    ).toBe(true);
  });

  it('should not show the dispute action to staff', async () => {
    await createComponent('SafetyManager');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];

    expect(
      buttons.some((button) => button.textContent?.includes('Dispute')),
    ).toBe(false);
  });

  it('should show staff review actions for a new event', async () => {
    await createComponent('Admin');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];

    expect(
      buttons.some((button) => button.textContent?.includes('Mark reviewed')),
    ).toBe(true);
  });

  it('should show an error state when the API request fails', async () => {
    await createComponent('Driver');

    api.getEvents.mockReturnValue(
      throwError(() => ({ error: { detail: 'Request failed' } })),
    );

    component.loadEvents();
    fixture.detectChanges();

    expect(component.state()).toBe('error');
    expect(component.errorMessage()).toBe(
      'Something went wrong. Please try again.',
    );
  });

  it('should send a dispute with the supplied reason', async () => {
    await createComponent('Driver');

    component.openDispute(sampleEvent);
    component.submitAction('This event is incorrect.');

    expect(api.submitDispute).toHaveBeenCalledWith(
      sampleEvent.id,
      { reason: 'This event is incorrect.' },
    );

    expect(toast.success).toHaveBeenCalled();
  });

  it('should reject a dispute reason shorter than five characters', async () => {
    await createComponent('Driver');

    component.openDispute(sampleEvent);
    component.submitAction('No');

    expect(api.submitDispute).not.toHaveBeenCalled();
    expect(component.actionError()).toContain('5 and 1000');
  });

  it('should clear filters and reload the first page', async () => {
    await createComponent('Driver');

    component.clearFilters();

    expect(component.page()).toBe(1);
    expect(component.typeFilter()).toBe('');
    expect(component.severityFilter()).toBe('');
    expect(api.getEvents).toHaveBeenCalledTimes(2);
  });

  it('should allow staff to mark a new event as reviewed', async () => {
    await createComponent('Admin');

    await component.markReviewed(sampleEvent);

    expect(confirm.ask).toHaveBeenCalled();
    expect(api.markReviewed).toHaveBeenCalledWith(sampleEvent.id);
    expect(toast.success).toHaveBeenCalledWith(
      'Event marked as reviewed.',
    );
  });

  it('should not allow a driver to mark an event as reviewed', async () => {
    await createComponent('Driver');

    await component.markReviewed(sampleEvent);

    expect(api.markReviewed).not.toHaveBeenCalled();
  });

  it('should allow staff to accept a disputed event', async () => {
    await createComponent('SafetyManager');

    const disputedEvent: DrivingEventDto = {
      ...sampleEvent,
      reviewStatus: 'Disputed',
      disputeReason: 'I believe this event is incorrect.',
    };

    await component.acceptDispute(disputedEvent);

    expect(confirm.ask).toHaveBeenCalled();
    expect(api.acceptDispute).toHaveBeenCalledWith(disputedEvent.id);
    expect(toast.success).toHaveBeenCalledWith('Dispute accepted.');
  });

  it('should allow staff to dismiss a disputed event with a note', async () => {
    await createComponent('Admin');

    const disputedEvent: DrivingEventDto = {
      ...sampleEvent,
      reviewStatus: 'Disputed',
      disputeReason: 'I believe this event is incorrect.',
    };

    component.openDismiss(disputedEvent);
    component.submitAction('The event was reviewed and confirmed.');

    expect(api.dismissDispute).toHaveBeenCalledWith(
      disputedEvent.id,
      { note: 'The event was reviewed and confirmed.' },
    );

    expect(toast.success).toHaveBeenCalledWith(
      'The dispute was dismissed.',
    );
  });

  it('should not allow a driver to accept a disputed event', async () => {
    await createComponent('Driver');

    const disputedEvent: DrivingEventDto = {
      ...sampleEvent,
      reviewStatus: 'Disputed',
    };

    await component.acceptDispute(disputedEvent);

    expect(api.acceptDispute).not.toHaveBeenCalled();
  });

  it('should not allow disputes for events older than seven days', async () => {
    await createComponent('Driver');

    const oldEvent: DrivingEventDto = {
      ...sampleEvent,
      occurredAt: new Date(
        Date.now() - 8 * 24 * 60 * 60 * 1000,
      ).toISOString(),
    };

    expect(component.canDispute(oldEvent)).toBe(false);
  });

  it('should not allow disputes for an already disputed event', async () => {
    await createComponent('Driver');

    const disputedEvent: DrivingEventDto = {
      ...sampleEvent,
      reviewStatus: 'Disputed',
    };

    expect(component.canDispute(disputedEvent)).toBe(false);
  });
});
