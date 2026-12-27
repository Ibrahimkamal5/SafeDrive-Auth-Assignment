import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { signal } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Subject, of, throwError } from 'rxjs';

import { Notifications } from './notifications';
import { Auth } from '../../services/auth';
import { LiveMonitoring } from '../../services/live-monitoring';
import { NotificationsApi } from '../../services/notifications';
import { ShellData } from '../../services/shell-data';
import { ToastService } from '../../services/toast';
import type { NotificationItem } from '../../models/shell.models';

const sampleNotification: NotificationItem = {
  id: 12,
  title: 'Speeding event detected',
  message: 'A speeding event was detected during your trip.',
  link: '/events/12',
  isRead: false,
  createdAt: new Date().toISOString(),
};

const readNotification: NotificationItem = {
  ...sampleNotification,
  id: 13,
  title: 'Coaching session scheduled',
  link: '/coaching-sessions',
  isRead: true,
};

const pageResult = {
  items: [sampleNotification, readNotification],
  page: 1,
  pageSize: 10,
  totalCount: 2,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

describe('Notifications', () => {
  let fixture: ComponentFixture<Notifications>;
  let component: any;

  let api: {
    list: ReturnType<typeof vi.fn<NotificationsApi['list']>>;
    markRead: ReturnType<typeof vi.fn<NotificationsApi['markRead']>>;
    markAllRead: ReturnType<typeof vi.fn<NotificationsApi['markAllRead']>>;
  };

  let shell: {
    unreadCount: ReturnType<typeof signal<number | null>>;
    loadUnread: ReturnType<typeof vi.fn<ShellData['loadUnread']>>;
  };

  let toast: {
    success: ReturnType<typeof vi.fn<ToastService['success']>>;
    error: ReturnType<typeof vi.fn<ToastService['error']>>;
  };

  let router: {
    navigateByUrl: ReturnType<typeof vi.fn<Router['navigateByUrl']>>;
  };

  let currentRole: ReturnType<typeof signal<string | null>>;

  let pushed: Subject<NotificationItem>;

  async function createComponent(role = 'Driver'): Promise<void> {
    currentRole = signal<string | null>(role);

    api = {
      list: vi.fn<NotificationsApi['list']>(),
      markRead: vi.fn<NotificationsApi['markRead']>(),
      markAllRead: vi.fn<NotificationsApi['markAllRead']>(),
    };

    shell = {
      unreadCount: signal<number | null>(1),
      loadUnread: vi.fn<ShellData['loadUnread']>(),
    };

    toast = {
      success: vi.fn<ToastService['success']>(),
      error: vi.fn<ToastService['error']>(),
    };

    router = {
      navigateByUrl: vi.fn<Router['navigateByUrl']>().mockResolvedValue(true),
    };

    pushed = new Subject<NotificationItem>();

    api.list.mockReturnValue(of(pageResult));
    api.markRead.mockReturnValue(of(void 0));
    api.markAllRead.mockReturnValue(of(void 0));

    await TestBed.configureTestingModule({
      imports: [Notifications],
      providers: [
        { provide: NotificationsApi, useValue: api },
        { provide: ShellData, useValue: shell },
        {
          provide: Auth,
          useValue: { role: currentRole },
        },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast },
        { provide: LiveMonitoring, useValue: { notifications$: pushed.asObservable() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Notifications);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('shows a notification pushed by the server at the top of the first page', async () => {
    await createComponent();
    const live: NotificationItem = { ...sampleNotification, id: 99, title: 'Dispute upheld' };

    pushed.next(live);
    pushed.next(live); // the same push twice is shown once
    fixture.detectChanges();

    expect(component.items().map((item: NotificationItem) => item.id)).toEqual([99, 12, 13]);
    expect(component.totalCount()).toBe(3);
    expect(fixture.nativeElement.textContent).toContain('Dispute upheld');
  });

  it('keeps the list of a later page and only updates the total', async () => {
    await createComponent();
    component.page.set(2);

    pushed.next({ ...sampleNotification, id: 99 });

    expect(component.items().map((item: NotificationItem) => item.id)).toEqual([12, 13]);
    expect(component.totalCount()).toBe(3);
  });

  it('should create the notifications page', async () => {
    await createComponent();

    expect(component).toBeTruthy();
  });

  it('should load notifications when the page opens', async () => {
    await createComponent();

    expect(api.list).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10,
      unreadOnly: undefined,
    });

    expect(component.items()).toEqual(pageResult.items);
    expect(component.state()).toBe('ready');
    expect(component.totalCount()).toBe(2);
  });

  it('should show notification titles and messages', async () => {
    await createComponent();

    expect(fixture.nativeElement.textContent).toContain('Speeding event detected');
    expect(fixture.nativeElement.textContent).toContain(
      'A speeding event was detected during your trip.',
    );
  });

  it('should filter unread notifications', async () => {
    await createComponent();

    component.setFilter('unread');

    expect(component.filter()).toBe('unread');
    expect(component.page()).toBe(1);
    expect(api.list).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 10,
      unreadOnly: true,
    });
  });

  it('should ignore an unsupported filter value', async () => {
    await createComponent();

    component.setFilter('invalid');

    expect(component.filter()).toBe('all');
    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('should change pages and reload notifications', async () => {
    await createComponent();

    component.totalPages.set(2);

    api.list.mockReturnValue(
      of({
        ...pageResult,
        page: 2,
        totalCount: 20,
        totalPages: 2,
      }),
    );

    component.changePage(2);

    expect(api.list).toHaveBeenLastCalledWith({
      page: 2,
      pageSize: 10,
      unreadOnly: undefined,
    });
  });

  it('should not request an invalid page', async () => {
    await createComponent();

    component.changePage(5);

    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('should return to the previous page when the current page becomes empty', async () => {
    await createComponent();

    const previousPageResult = {
      ...pageResult,
      items: [sampleNotification],
      page: 1,
      totalCount: 1,
      totalPages: 1,
    };

    const emptyPageResult = {
      ...pageResult,
      items: [],
      page: 2,
      totalCount: 10,
      totalPages: 1,
    };

    api.list.mockReturnValueOnce(of(emptyPageResult)).mockReturnValueOnce(of(previousPageResult));

    component.page.set(2);
    component.filter.set('unread');
    component.loadNotifications();

    expect(api.list).toHaveBeenNthCalledWith(2, {
      page: 2,
      pageSize: 10,
      unreadOnly: true,
    });

    expect(api.list).toHaveBeenNthCalledWith(3, {
      page: 1,
      pageSize: 10,
      unreadOnly: true,
    });

    expect(component.page()).toBe(1);
    expect(component.items()).toEqual(previousPageResult.items);
    expect(component.state()).toBe('ready');
  });

  it('should move to the last available page when the current page becomes empty', async () => {
    await createComponent();

    const emptyPageResult = {
      ...pageResult,
      items: [],
      page: 5,
      totalCount: 20,
      totalPages: 2,
    };

    const availablePageResult = {
      ...pageResult,
      items: [sampleNotification],
      page: 2,
      totalCount: 20,
      totalPages: 2,
    };

    api.list.mockReturnValueOnce(of(emptyPageResult)).mockReturnValueOnce(of(availablePageResult));

    component.page.set(5);
    component.filter.set('unread');
    component.loadNotifications();

    expect(api.list).toHaveBeenNthCalledWith(2, {
      page: 5,
      pageSize: 10,
      unreadOnly: true,
    });

    expect(api.list).toHaveBeenNthCalledWith(3, {
      page: 2,
      pageSize: 10,
      unreadOnly: true,
    });

    expect(component.page()).toBe(2);
    expect(component.items()).toEqual(availablePageResult.items);
    expect(component.state()).toBe('ready');
  });

  it('should show an error state when loading fails', async () => {
    await createComponent();

    api.list.mockReturnValue(throwError(() => ({ error: { detail: 'Request failed' } })));

    component.loadNotifications();
    fixture.detectChanges();

    expect(component.state()).toBe('error');
    expect(component.errorMessage()).toBe('Something went wrong. Please try again.');
  });

  it('should mark an unread notification as read', async () => {
    await createComponent();

    component.markRead(sampleNotification);

    expect(api.markRead).toHaveBeenCalledWith(sampleNotification.id);
    expect(shell.loadUnread).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Notification marked as read.');
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('should not mark an already-read notification as read', async () => {
    await createComponent();

    component.markRead(readNotification);

    expect(api.markRead).not.toHaveBeenCalled();
  });

  it('should show an error when marking a notification fails', async () => {
    await createComponent();

    api.markRead.mockReturnValue(throwError(() => ({ error: { detail: 'Request failed' } })));

    component.markRead(sampleNotification);

    expect(toast.error).toHaveBeenCalledWith('Something went wrong. Please try again.');
    expect(component.submittingId()).toBeNull();
  });

  it('should mark all notifications as read', async () => {
    await createComponent();

    component.markAllRead();

    expect(api.markAllRead).toHaveBeenCalled();
    expect(shell.loadUnread).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('All notifications marked as read.');
    expect(component.page()).toBe(1);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('should not mark all when there are no unread notifications', async () => {
    await createComponent();

    shell.unreadCount.set(0);
    component.markAllRead();

    expect(api.markAllRead).not.toHaveBeenCalled();
  });

  it('should not mark all when the unread count is not loaded', async () => {
    await createComponent();

    shell.unreadCount.set(null);
    component.markAllRead();

    expect(api.markAllRead).not.toHaveBeenCalled();
  });

  it('should mark all when unread notifications exist outside the current page', async () => {
    await createComponent();

    component.items.set([readNotification]);
    shell.unreadCount.set(3);

    component.markAllRead();

    expect(api.markAllRead).toHaveBeenCalledTimes(1);
    expect(shell.loadUnread).toHaveBeenCalled();
  });

  it('should show an error when marking all notifications fails', async () => {
    await createComponent();

    api.markAllRead.mockReturnValue(throwError(() => ({ error: { detail: 'Request failed' } })));

    component.markAllRead();

    expect(toast.error).toHaveBeenCalledWith('Something went wrong. Please try again.');
    expect(component.markingAll()).toBe(false);
  });

  it('should open an event notification using the events page', async () => {
    await createComponent();

    component.openNotification(sampleNotification);

    expect(api.markRead).toHaveBeenCalledWith(sampleNotification.id);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/events');
  });

  it('should open a coaching notification using the coaching page', async () => {
    await createComponent();

    const notification = {
      ...sampleNotification,
      link: '/coaching-sessions/25',
      isRead: true,
    };

    component.openNotification(notification);

    expect(router.navigateByUrl).toHaveBeenCalledWith('/coaching');
    expect(api.markRead).not.toHaveBeenCalled();
  });

  it('should allow staff to open driver notifications', async () => {
    await createComponent('SafetyManager');

    const notification = {
      ...sampleNotification,
      link: '/drivers/3',
      isRead: true,
    };

    component.openNotification(notification);

    expect(router.navigateByUrl).toHaveBeenCalledWith('/drivers/3');
  });

  it('should not allow drivers to open staff-only driver links', async () => {
    await createComponent('Driver');

    const notification = {
      ...sampleNotification,
      link: '/drivers/3',
      isRead: true,
    };

    component.openNotification(notification);

    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('should allow admins to open account-locked notifications', async () => {
    await createComponent('Admin');

    const notification = {
      ...sampleNotification,
      link: '/users/42',
      isRead: true,
    };

    component.openNotification(notification);

    expect(router.navigateByUrl).toHaveBeenCalledWith('/users?status=locked');
  });

  it('should reject external notification links', async () => {
    await createComponent();

    const notification = {
      ...sampleNotification,
      link: 'https://example.com',
      isRead: true,
    };

    component.openNotification(notification);

    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('should reject protocol-relative notification links', async () => {
    await createComponent();

    const notification = {
      ...sampleNotification,
      link: '//example.com/path',
      isRead: true,
    };

    component.openNotification(notification);

    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('should mark an unread notification as read when its link is unsupported', async () => {
    await createComponent();

    const notification = {
      ...sampleNotification,
      link: '/unknown/path',
    };

    component.openNotification(notification);

    expect(api.markRead).toHaveBeenCalledWith(notification.id);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
