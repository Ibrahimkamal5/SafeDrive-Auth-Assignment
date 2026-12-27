import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { Events } from './events';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { DriversApi } from '../../services/drivers';
import { EventsApi } from '../../services/events';
import { ShellData } from '../../services/shell-data';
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

  let shell: { loadActivity: ReturnType<typeof vi.fn<ShellData['loadActivity']>> };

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

    shell = { loadActivity: vi.fn<ShellData['loadActivity']>() };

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
        {
          provide: DriversApi,
          useValue: {
            list: () =>
              of({
                items: [{ id: 3, fullName: 'Omar Khalil' }],
                page: 1,
                pageSize: 100,
                totalCount: 1,
                totalPages: 1,
                hasNextPage: false,
                hasPreviousPage: false,
              }),
          },
        },
        { provide: ToastService, useValue: toast },
        { provide: ShellData, useValue: shell },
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
        sortDirection: 'desc',
      }),
    );
  });

  it('should show the dispute action to a driver for an eligible event', async () => {
    await createComponent('Driver');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];

    expect(buttons.some((button) => button.textContent?.includes('Dispute'))).toBe(true);
  });

  it('should not show the dispute action to staff', async () => {
    await createComponent('SafetyManager');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('tbody button'),
    ) as HTMLButtonElement[];

    expect(buttons.some((button) => button.textContent?.trim() === 'Dispute')).toBe(false);
  });

  it('should show staff review actions for a new event', async () => {
    await createComponent('Admin');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];

    expect(buttons.some((button) => button.textContent?.includes('Mark reviewed'))).toBe(true);
  });

  it('should show an error state when the API request fails', async () => {
    await createComponent('Driver');

    api.getEvents.mockReturnValue(throwError(() => ({ error: { detail: 'Request failed' } })));

    component.loadEvents();
    fixture.detectChanges();

    expect(component.state()).toBe('error');
    expect(component.errorMessage()).toBe('Something went wrong. Please try again.');
  });

  it('should send a dispute with the supplied reason', async () => {
    await createComponent('Driver');

    component.openDispute(sampleEvent);
    component.actionText.setValue('  This event is incorrect.  ');
    component.submitAction();

    expect(api.submitDispute).toHaveBeenCalledWith(sampleEvent.id, {
      reason: 'This event is incorrect.',
    });

    expect(toast.success).toHaveBeenCalled();
    expect(shell.loadActivity).not.toHaveBeenCalled(); // drivers have no disputes count
  });

  it('should reject a dispute reason shorter than five characters', async () => {
    await createComponent('Driver');

    component.openDispute(sampleEvent);
    component.actionText.setValue('No');
    component.submitAction();
    fixture.detectChanges();

    expect(api.submitDispute).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-error="actionText"]')
        ?.textContent,
    ).toContain('between 5 and 1000 characters');
  });

  it('should ask for a reason when the dispute is sent empty, and clear it when a new dialog opens', async () => {
    await createComponent('Driver');

    component.openDispute(sampleEvent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[data-error="actionText"]')).toBeNull();

    element
      .querySelector<HTMLFormElement>('[role="dialog"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(api.submitDispute).not.toHaveBeenCalled();
    expect(element.querySelector('[data-error="actionText"]')?.textContent).toContain(
      'Enter your reason.',
    );

    component.closeAction();
    component.openDispute(sampleEvent);
    fixture.detectChanges();

    expect(component.actionText.value).toBe('');
    expect(element.querySelector('[data-error="actionText"]')).toBeNull();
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
    expect(toast.success).toHaveBeenCalledWith('Event marked as reviewed.');
  });

  it('should not allow a driver to mark an event as reviewed', async () => {
    await createComponent('Driver');

    await component.markReviewed(sampleEvent);

    expect(api.markReviewed).not.toHaveBeenCalled();
  });

  it('should allow staff to keep a disputed event in the score', async () => {
    await createComponent('SafetyManager');

    const disputedEvent: DrivingEventDto = {
      ...sampleEvent,
      reviewStatus: 'Disputed',
      disputeReason: 'I believe this event is incorrect.',
    };

    await component.acceptDispute(disputedEvent);

    expect(confirm.ask).toHaveBeenCalled();
    expect(api.acceptDispute).toHaveBeenCalledWith(disputedEvent.id);
    expect(toast.success).toHaveBeenCalledWith('The event was kept in the driver’s score.');
    expect(shell.loadActivity).toHaveBeenCalledTimes(1); // the sidebar count of open disputes
  });

  it('should allow staff to remove a disputed event from the score with a note', async () => {
    await createComponent('Admin');

    const disputedEvent: DrivingEventDto = {
      ...sampleEvent,
      reviewStatus: 'Disputed',
      disputeReason: 'I believe this event is incorrect.',
    };

    component.openDismiss(disputedEvent);
    component.actionText.setValue('GPS glitch confirmed on this road.');
    component.submitAction();

    expect(api.dismissDispute).toHaveBeenCalledWith(disputedEvent.id, {
      note: 'GPS glitch confirmed on this road.',
    });

    expect(toast.success).toHaveBeenCalledWith('The event was removed from the driver’s score.');
    expect(shell.loadActivity).toHaveBeenCalledTimes(1); // the sidebar count of open disputes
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
      occurredAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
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

  it('opens staff on the disputed events and drivers on all their events', async () => {
    await createComponent('SafetyManager');
    expect(api.getEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ reviewStatus: 'Disputed' }),
    );
    TestBed.resetTestingModule();

    await createComponent('Driver');
    expect(api.getEvents.mock.lastCall?.[0].reviewStatus).toBeUndefined();
  });

  it('shows the driver name to staff instead of the id', async () => {
    await createComponent('Admin');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Omar Khalil');
  });

  it('labels the dispute decisions by their effect on the score', async () => {
    await createComponent('SafetyManager');
    api.getEvents.mockReturnValue(
      of({ ...pageResult, items: [{ ...sampleEvent, reviewStatus: 'Disputed' }] }),
    );
    component.loadEvents();
    fixture.detectChanges();

    const labels = (
      Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    ).map((b) => b.textContent?.trim());
    expect(labels).toContain('Keep event');
    expect(labels).toContain('Remove event');
    expect(labels).not.toContain('Accept');
    expect(labels).not.toContain('Dismiss');
  });

  it('applies a filter at once and goes back to page 1', async () => {
    await createComponent('Driver');
    component.page.set(3);

    component.setFilter('severity', 'High');

    expect(component.page()).toBe(1);
    expect(api.getEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ severity: 'High', page: 1 }),
    );
  });

  it('sends the date range as whole days', async () => {
    await createComponent('Driver');

    component.setFilter('from', '2026-12-01');
    component.setFilter('to', '2026-12-07');

    const query = api.getEvents.mock.lastCall?.[0];
    expect(new Date(query!.from!).getDate()).toBe(1);
    expect(new Date(query!.from!).getHours()).toBe(0);
    expect(new Date(query!.to!).getDate()).toBe(7);
    expect(new Date(query!.to!).getHours()).toBe(23);
  });

  it('sorts by a column header and flips the order on a second click', async () => {
    await createComponent('Driver');

    component.sortOn('severity');
    expect(api.getEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ sortBy: 'severity', sortDirection: 'desc' }),
    );

    component.sortOn('severity');
    expect(api.getEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ sortBy: 'severity', sortDirection: 'asc' }),
    );
  });
});
