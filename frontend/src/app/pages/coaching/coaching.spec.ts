import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { Coaching } from './coaching';
import { Auth } from '../../services/auth';
import { CoachingApi } from '../../services/coaching';
import { DriversApi } from '../../services/drivers';
import { EventsApi } from '../../services/events';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toast';
import type { CoachingSessionDto } from '../../models/coaching.models';
import type { DrivingEventDto } from '../../models/driving-event.models';
import type { DriverDto } from '../../models/driver.models';
import type { PagedResult } from '../../models/api.models';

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

const dismissedEvent: DrivingEventDto = {
  ...sampleEvent,
  id: 13,
  reviewStatus: 'Dismissed',
};

function createSession(
  scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
): CoachingSessionDto {
  return {
    id: 4,
    driverId: 3,
    driverName: 'Omar Khalil',
    managerId: 1,
    managerName: 'Safety Manager',
    scheduledAt,
    topic: 'Safe driving practices',
    status: 'Scheduled',
    notes: null,
    createdAt: new Date().toISOString(),
    events: [sampleEvent],
  };
}

describe('Coaching', () => {
  let fixture: ComponentFixture<Coaching>;
  let component: any;

  let api: {
    list: ReturnType<typeof vi.fn<CoachingApi['list']>>;
    create: ReturnType<typeof vi.fn<CoachingApi['create']>>;
    reschedule: ReturnType<typeof vi.fn<CoachingApi['reschedule']>>;
    complete: ReturnType<typeof vi.fn<CoachingApi['complete']>>;
    markMissed: ReturnType<typeof vi.fn<CoachingApi['markMissed']>>;
  };

  let driversApi: {
    list: ReturnType<typeof vi.fn<DriversApi['list']>>;
  };

  let eventsApi: {
    getEvents: ReturnType<typeof vi.fn<EventsApi['getEvents']>>;
  };

  let toast: {
    success: ReturnType<typeof vi.fn<ToastService['success']>>;
    error: ReturnType<typeof vi.fn<ToastService['error']>>;
  };

  let confirm: { ask: ReturnType<typeof vi.fn<ConfirmService['ask']>> };

  let currentRole: ReturnType<typeof signal<string | null>>;

  const pageResult = {
    items: [createSession()],
    page: 1,
    pageSize: 10,
    totalCount: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  } as PagedResult<CoachingSessionDto>;

  async function createComponent(role: string): Promise<void> {
    currentRole = signal<string | null>(role);

    api = {
      list: vi.fn<CoachingApi['list']>(),
      create: vi.fn<CoachingApi['create']>(),
      reschedule: vi.fn<CoachingApi['reschedule']>(),
      complete: vi.fn<CoachingApi['complete']>(),
      markMissed: vi.fn<CoachingApi['markMissed']>(),
    };

    driversApi = {
      list: vi.fn<DriversApi['list']>(),
    };

    eventsApi = {
      getEvents: vi.fn<EventsApi['getEvents']>(),
    };

    toast = {
      success: vi.fn<ToastService['success']>(),
      error: vi.fn<ToastService['error']>(),
    };

    confirm = { ask: vi.fn<ConfirmService['ask']>().mockResolvedValue(true) };

    api.list.mockReturnValue(of(pageResult));
    api.create.mockReturnValue(of(createSession()));
    api.reschedule.mockReturnValue(of(createSession()));
    api.complete.mockReturnValue(of({ ...createSession(), status: 'Completed' }));
    api.markMissed.mockReturnValue(of({ ...createSession(), status: 'Missed' }));

    driversApi.list.mockReturnValue(
      of({
        items: [
          {
            id: 3,
            fullName: 'Omar Khalil',
            isActive: true,
          } as DriverDto,
          {
            id: 4,
            fullName: 'Inactive Driver',
            isActive: false,
          } as DriverDto,
        ],
        page: 1,
        pageSize: 100,
        totalCount: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      } as PagedResult<DriverDto>),
    );

    eventsApi.getEvents.mockReturnValue(
      of({
        items: [sampleEvent, dismissedEvent],
        page: 1,
        pageSize: 100,
        totalCount: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      } as PagedResult<DrivingEventDto>),
    );

    await TestBed.configureTestingModule({
      imports: [Coaching],
      providers: [
        { provide: CoachingApi, useValue: api },
        { provide: DriversApi, useValue: driversApi },
        { provide: EventsApi, useValue: eventsApi },
        {
          provide: Auth,
          useValue: {
            role: currentRole,
          },
        },
        { provide: ToastService, useValue: toast },
        { provide: ConfirmService, useValue: confirm },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Coaching);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('should create the coaching page', async () => {
    await createComponent('Driver');

    expect(component).toBeTruthy();
  });

  it('should load coaching sessions when the page opens', async () => {
    await createComponent('Driver');

    expect(api.list).toHaveBeenCalled();
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(component.scheduled()).toEqual(pageResult.items);
    expect(component.history()).toEqual(pageResult.items);
    expect(component.state()).toBe('ready');
  });

  it('should load every scheduled session soonest first and one page of history most recent first', async () => {
    await createComponent('Driver');

    expect(api.list).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Scheduled',
        page: 1,
        sortBy: 'scheduledAt',
        sortDirection: 'asc',
      }),
    );
    expect(api.list).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'Completed',
        page: 1,
        pageSize: 10,
        sortBy: 'scheduledAt',
        sortDirection: 'desc',
      }),
    );
  });

  it('should list overdue scheduled sessions as awaiting an outcome', async () => {
    const overdue = {
      ...createSession(new Date(Date.now() - 60 * 60 * 1000).toISOString()),
      id: 7,
    };
    await createComponent('SafetyManager');

    component.scheduled.set([overdue, createSession()]);

    expect(component.needsOutcome().map((s: CoachingSessionDto) => s.id)).toEqual([7]);
    expect(component.upcoming().map((s: CoachingSessionDto) => s.id)).toEqual([4]);
  });

  it('should load missed sessions from the first page when the history tab changes', async () => {
    await createComponent('SafetyManager');
    component.page.set(3);
    api.list.mockClear();

    component.setHistoryStatus('Missed');

    expect(api.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'Missed', page: 1 }));
  });

  it('should filter both lists by driver for staff', async () => {
    await createComponent('Admin');
    api.list.mockClear();

    component.setDriverFilter('3');

    expect(api.list).toHaveBeenCalledTimes(2);
    for (const call of api.list.mock.calls) {
      expect(call[0]).toEqual(expect.objectContaining({ driverId: 3 }));
    }
  });

  it('should show readable event types on the session cards', async () => {
    await createComponent('Driver');

    expect(component.typeLabel('HarshBraking')).toBe('Harsh braking');
    expect(fixture.nativeElement.querySelector('.event-chips')?.textContent).toContain('Speeding');
  });

  it('should show the schedule button to staff', async () => {
    await createComponent('SafetyManager');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];

    expect(buttons.some((button) => button.textContent?.includes('Schedule session'))).toBe(true);
  });

  it('should not show the schedule button to a driver', async () => {
    await createComponent('Driver');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];

    expect(buttons.some((button) => button.textContent?.includes('Schedule session'))).toBe(false);
  });

  it('should load active drivers for staff', async () => {
    await createComponent('Admin');

    expect(driversApi.list).toHaveBeenCalled();
    expect(component.drivers().map((driver: DriverDto) => driver.id)).toEqual([3]);
  });

  it('should not load the drivers list for a driver', async () => {
    await createComponent('Driver');

    expect(driversApi.list).not.toHaveBeenCalled();
  });

  it('should load eligible events when a driver is selected', async () => {
    await createComponent('SafetyManager');

    component.openCreateForm();
    fixture.detectChanges();

    const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '[role="dialog"] select',
    )!;
    select.value = '3';
    select.dispatchEvent(new Event('change'));

    expect(component.createForm.controls.driverId.value).toBe('3');
    expect(eventsApi.getEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: 3,
        page: 1,
        pageSize: 100,
      }),
    );

    expect(component.availableEvents().map((event: DrivingEventDto) => event.id)).toEqual([12]);
  });

  it('should show every field message and send nothing when an empty schedule form is saved', async () => {
    await createComponent('Admin');
    component.openCreateForm();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[data-error]')).toBeNull();

    element
      .querySelector<HTMLFormElement>('[role="dialog"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(api.create).not.toHaveBeenCalled();
    expect(element.querySelector('[data-error="driverId"]')?.textContent).toContain(
      'Select a driver.',
    );
    expect(element.querySelector('[data-error="scheduledAt"]')?.textContent).toContain(
      'Choose a date and time.',
    );
    expect(element.querySelector('[data-error="topic"]')?.textContent).toContain(
      'Topic is required.',
    );
  });

  it('should reject a past date, a blank topic and no selected event', async () => {
    await createComponent('Admin');

    const form = component.createForm;
    form.controls.driverId.setValue('3');
    form.controls.scheduledAt.setValue(
      new Date(Date.now() - 60 * 60 * 1000).toISOString().slice(0, 16),
    );
    form.controls.topic.setValue('    ');

    component.createSession();

    expect(api.create).not.toHaveBeenCalled();
    expect(form.controls.scheduledAt.hasError('futureDateTime')).toBe(true);
    expect(form.controls.topic.hasError('trimmedLength')).toBe(true);
    expect(form.controls.eventIds.hasError('atLeastOne')).toBe(true);
    expect(form.controls.eventIds.touched).toBe(true);
  });

  it('should show the events message when the selected driver has no ticked event', async () => {
    await createComponent('Admin');
    component.openCreateForm();
    component.createForm.controls.driverId.setValue('3');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    element
      .querySelector<HTMLFormElement>('[role="dialog"] form')!
      .dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element.querySelector('[data-error="eventIds"]')?.textContent).toContain(
      'Select at least one driving event.',
    );

    const box = element.querySelector<HTMLInputElement>('.event-option input[type="checkbox"]')!;
    box.checked = true;
    box.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component.createForm.controls.eventIds.value).toEqual([12]);
    expect(element.querySelector('[data-error="eventIds"]')).toBeNull();
  });

  it('should create a coaching session with the selected event', async () => {
    await createComponent('Admin');

    const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16);

    component.showCreateForm.set(true);
    component.createForm.setValue({
      driverId: '3',
      scheduledAt,
      topic: '  Safe driving practices  ',
      eventIds: [12],
    });

    component.createSession();

    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: 3,
        topic: 'Safe driving practices',
        eventIds: [12],
      }),
    );

    expect(toast.success).toHaveBeenCalled();
    expect(component.showCreateForm()).toBe(false);
    expect(component.createForm.getRawValue()).toEqual({
      driverId: '',
      scheduledAt: '',
      topic: '',
      eventIds: [],
    });
  });

  it('should allow staff to reschedule a scheduled session', async () => {
    await createComponent('SafetyManager');

    const session = createSession();
    component.openReschedule(session);

    expect(component.action()).toBe('reschedule');

    const newDate = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().slice(0, 16);

    expect(component.actionForm.controls.notes.disabled).toBe(true);
    component.actionForm.controls.scheduledAt.setValue(newDate);
    component.submitAction();

    expect(api.reschedule).toHaveBeenCalledWith(
      session.id,
      expect.objectContaining({
        scheduledAt: expect.any(String),
      }),
    );
    expect(toast.success).toHaveBeenCalled();
  });

  it('should allow staff to complete a session after its scheduled time', async () => {
    await createComponent('Admin');

    const session = createSession(new Date(Date.now() - 60 * 60 * 1000).toISOString());

    component.openComplete(session);
    expect(component.action()).toBe('complete');

    expect(component.actionForm.controls.scheduledAt.disabled).toBe(true);
    component.actionForm.controls.notes.setValue('Driver demonstrated improvement.');
    component.submitAction();

    expect(api.complete).toHaveBeenCalledWith(session.id, {
      notes: 'Driver demonstrated improvement.',
    });
    expect(toast.success).toHaveBeenCalled();
  });

  it('should reject completion notes shorter than three characters', async () => {
    await createComponent('Admin');

    const session = createSession(new Date(Date.now() - 60 * 60 * 1000).toISOString());

    component.openComplete(session);
    component.actionForm.controls.notes.setValue('No');
    component.submitAction();
    fixture.detectChanges();

    expect(api.complete).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-error="notes"]')?.textContent,
    ).toContain('between 3 and 2000 characters');
  });

  it('should reject rescheduling to a time that has passed', async () => {
    await createComponent('SafetyManager');

    component.openReschedule(createSession());
    component.actionForm.controls.scheduledAt.setValue(
      new Date(Date.now() - 60 * 60 * 1000).toISOString().slice(0, 16),
    );
    component.submitAction();
    fixture.detectChanges();

    expect(api.reschedule).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-error="rescheduleAt"]')
        ?.textContent,
    ).toContain('Choose a future date and time.');
  });

  it('should allow staff to mark a past scheduled session as missed', async () => {
    await createComponent('SafetyManager');

    const session = createSession(new Date(Date.now() - 60 * 60 * 1000).toISOString());

    await component.markMissed(session);

    expect(confirm.ask).toHaveBeenCalledWith(expect.objectContaining({ tone: 'danger' }));
    expect(api.markMissed).toHaveBeenCalledWith(session.id);
    expect(toast.success).toHaveBeenCalled();
  });

  it('should keep the session scheduled when marking it as missed is cancelled', async () => {
    await createComponent('SafetyManager');
    confirm.ask.mockResolvedValue(false);

    await component.markMissed(createSession(new Date(Date.now() - 60 * 60 * 1000).toISOString()));

    expect(api.markMissed).not.toHaveBeenCalled();
  });

  it('should open the schedule form empty, without messages from an earlier visit', async () => {
    await createComponent('Admin');
    component.openCreateForm();
    component.createForm.controls.topic.setValue('ab');
    component.createForm.controls.topic.markAsTouched();
    component.closeCreateForm();
    // A field that loses focus while the form closes is marked touched after the reset.
    component.createForm.controls.topic.markAsTouched();

    component.openCreateForm();
    fixture.detectChanges();

    expect(component.createForm.controls.topic.touched).toBe(false);
    expect((fixture.nativeElement as HTMLElement).querySelector('[data-error]')).toBeNull();
  });

  it('should close the schedule form with Escape', async () => {
    await createComponent('SafetyManager');
    component.openCreateForm();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(component.showCreateForm()).toBe(false);
  });

  it('should not allow a driver to mark a session as missed', async () => {
    await createComponent('Driver');

    const session = createSession(new Date(Date.now() - 60 * 60 * 1000).toISOString());

    await component.markMissed(session);

    expect(api.markMissed).not.toHaveBeenCalled();
  });

  it('should show an error state when loading sessions fails', async () => {
    await createComponent('Driver');

    api.list.mockReturnValue(throwError(() => ({ error: { detail: 'Request failed' } })));

    component.loadSessions();
    fixture.detectChanges();

    expect(component.state()).toBe('error');
    expect(component.errorMessage()).toBe('Something went wrong. Please try again.');
  });
});
