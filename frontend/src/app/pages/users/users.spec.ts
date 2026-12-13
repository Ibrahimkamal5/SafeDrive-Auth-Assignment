import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PagedResult } from '../../models/api.models';
import { UserDto } from '../../models/user.models';
import { Auth } from '../../services/auth';
import { ConfirmService } from '../../services/confirm';
import { ToastService } from '../../services/toast';
import { Users } from './users';

@Component({ template: 'new account' })
class NewUserStub {}

function user(id: number, overrides: Partial<UserDto> = {}): UserDto {
  return {
    id,
    fullName: `User ${id}`,
    email: `user${id}@safedrive.local`,
    phoneNumber: '0790000000',
    role: 'Driver',
    photoUrl: null,
    licenceNumber: null,
    joinedAt: null,
    currentScore: null,
    riskLevel: null,
    isActive: true,
    mustChangePassword: false,
    isLocked: false,
    lockedAt: null,
    createdAt: '2026-11-20T08:00:00Z',
    ...overrides,
  };
}

function page(items: UserDto[]): PagedResult<UserDto> {
  return {
    items,
    page: 1,
    pageSize: 10,
    totalCount: items.length,
    totalPages: items.length ? 1 : 0,
    hasNextPage: false,
    hasPreviousPage: false,
  };
}

describe('Users page', () => {
  let harness: RouterTestingHarness;
  let router: Router;
  let http: HttpTestingController;
  let confirm: ConfirmService;
  let toast: ToastService;

  const element = () => harness.routeNativeElement as HTMLElement;
  const rows = () => Array.from(element().querySelectorAll('tbody tr'));
  const list = (): TestRequest => http.expectOne((r) => r.url === '/api/users');
  const params = (req: TestRequest) =>
    Object.fromEntries(req.request.params.keys().map((k) => [k, req.request.params.get(k)]));

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  async function open(url: string, items: UserDto[] | null = null): Promise<TestRequest> {
    await harness.navigateByUrl(url);
    harness.detectChanges();
    const req = list();
    if (items) {
      req.flush(page(items));
      await settle();
    }
    return req;
  }

  /** Opens the row menu of a row and picks the item with this label. */
  async function choose(row: Element, label: string): Promise<void> {
    (row.querySelector('app-row-menu button.more') as HTMLButtonElement).click();
    harness.detectChanges();
    const item = Array.from(row.querySelectorAll<HTMLButtonElement>('[role=menuitem]')).find(
      (b) => b.textContent?.trim() === label,
    );
    expect(item, `menu item "${label}"`).toBeDefined();
    item!.click();
    await settle();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'users', component: Users },
            { path: 'users/new', component: NewUserStub },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { user: () => ({ id: 1 }) } },
      ],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
    confirm = TestBed.inject(ConfirmService);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => http.verify());

  it('asks for the first page sorted by name', async () => {
    const req = await open('/users');
    expect(params(req)).toEqual({
      sortBy: 'name',
      sortDirection: 'asc',
      page: '1',
      pageSize: '10',
    });
    req.flush(page([]));
  });

  it('shows each account with its role and status', async () => {
    await open('/users', [
      user(1, { fullName: 'Ibrahim Kamal', role: 'Admin' }),
      user(5, { fullName: 'Omar Khalil', isLocked: true, mustChangePassword: true }),
      user(6, { fullName: 'Hala Saleh', role: 'SafetyManager', isActive: false }),
    ]);

    const [me, omar, hala] = rows();
    expect(me.textContent).toContain('Ibrahim Kamal');
    expect(me.textContent).toContain('(you)');
    expect(me.textContent).toContain('Admin');
    expect(omar.textContent).toContain('Locked');
    expect(omar.textContent).toContain('Temporary password');
    expect(hala.textContent).toContain('Safety Manager');
    expect(hala.textContent).toContain('Inactive');
    expect(hala.classList).toContain('inactive');
  });

  it('gives no actions on the signed-in Admin’s own row', async () => {
    await open('/users', [user(1, { role: 'Admin' }), user(5)]);
    const [me, other] = rows();
    expect(me.querySelector('app-row-menu')).toBeNull();
    expect(other.querySelector('app-row-menu')).not.toBeNull();
  });

  it('turns the role and status filters into query parameters', async () => {
    const req = await open('/users?role=Driver&status=locked&search=omar');
    expect(params(req)).toMatchObject({ role: 'Driver', isLocked: 'true', search: 'omar' });
    expect(params(req)['isActive']).toBeUndefined();
    req.flush(page([]));
    await settle();

    const select = element().querySelector('select.status-filter') as HTMLSelectElement;
    select.value = 'inactive';
    select.dispatchEvent(new Event('change'));
    await settle();
    const next = list();
    expect(params(next)).toMatchObject({ role: 'Driver', isActive: 'false' });
    expect(params(next)['isLocked']).toBeUndefined();
    expect(router.url).toContain('status=inactive');
    next.flush(page([]));
  });

  it('ignores unknown filter values in the URL', async () => {
    const req = await open('/users?role=Owner&status=gone&sort=password');
    expect(params(req)).toEqual({
      sortBy: 'name',
      sortDirection: 'asc',
      page: '1',
      pageSize: '10',
    });
    req.flush(page([]));
  });

  it('sorts by a column and flips the order on a second click', async () => {
    await open('/users', [user(5)]);
    const roleHeader = () =>
      Array.from(element().querySelectorAll<HTMLButtonElement>('th button.sort')).find((b) =>
        b.textContent?.includes('Role'),
      )!;

    roleHeader().click();
    await settle();
    const first = list();
    expect(params(first)).toMatchObject({ sortBy: 'role', sortDirection: 'asc' });
    first.flush(page([user(5)]));
    await settle();

    roleHeader().click();
    await settle();
    const second = list();
    expect(params(second)).toMatchObject({ sortBy: 'role', sortDirection: 'desc' });
    second.flush(page([user(5)]));
  });

  it('unlocks a locked account and reloads the list', async () => {
    const success = vi.spyOn(toast, 'success');
    await open('/users', [user(5, { fullName: 'Omar Khalil', isLocked: true })]);

    await choose(rows()[0], 'Unlock account');
    const unlock = http.expectOne('/api/users/5/unlock');
    expect(unlock.request.method).toBe('POST');
    unlock.flush(user(5));
    await settle();

    expect(success).toHaveBeenCalledWith('Omar Khalil can sign in again.');
    list().flush(page([user(5)]));
  });

  it('asks before deactivating, and does nothing when cancelled', async () => {
    await open('/users', [user(5, { fullName: 'Omar Khalil' })]);

    await choose(rows()[0], 'Deactivate');
    expect(confirm.pending()?.title).toBe('Deactivate Omar Khalil?');
    confirm.answer(false);
    await settle();
    http.expectNone('/api/users/5/status');

    await choose(rows()[0], 'Deactivate');
    confirm.answer(true);
    await settle();
    const status = http.expectOne('/api/users/5/status');
    expect(status.request.body).toEqual({ isActive: false });
    status.flush(user(5, { isActive: false }));
    await settle();
    list().flush(page([user(5, { isActive: false })]));
  });

  it('changes the role after the Admin confirms, and warns that a licence number is removed', async () => {
    await open('/users', [user(5, { fullName: 'Omar Khalil', licenceNumber: 'DL-1' })]);

    await choose(rows()[0], 'Make Safety Manager');
    expect(confirm.pending()?.title).toBe('Make Omar Khalil a Safety Manager?');
    expect(confirm.pending()?.message).toContain('licence number is removed');
    confirm.answer(true);
    await settle();

    const role = http.expectOne('/api/users/5/role');
    expect(role.request.method).toBe('PUT');
    expect(role.request.body).toEqual({ role: 'SafetyManager' });
    role.flush(user(5, { role: 'SafetyManager' }));
    await settle();
    list().flush(page([user(5, { role: 'SafetyManager' })]));
  });

  it('shows the API message when a change is refused', async () => {
    const error = vi.spyOn(toast, 'error');
    await open('/users', [user(2, { role: 'Admin', fullName: 'Second Admin' })]);

    await choose(rows()[0], 'Make Driver');
    confirm.answer(true);
    await settle();
    http
      .expectOne('/api/users/2/role')
      .flush(
        { title: 'Conflict', detail: 'The system must keep at least one active Admin.' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();

    expect(error).toHaveBeenCalledWith('The system must keep at least one active Admin.');
    http.expectNone((r) => r.url === '/api/users');
  });

  it('offers to clear the filters when nothing matches', async () => {
    await open('/users?search=nobody&role=Admin', []);
    expect(element().textContent).toContain('No accounts match');

    (
      Array.from(element().querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Clear filters',
      ) as HTMLButtonElement
    ).click();
    await settle();
    expect(router.url).toBe('/users');
    list().flush(page([]));
  });

  it('shows an error with a retry button when the list cannot be loaded', async () => {
    const req = await open('/users');
    req.flush({ title: 'Server error' }, { status: 500, statusText: 'Server Error' });
    await settle();
    expect(element().textContent).toContain('Accounts could not be loaded');

    (
      Array.from(element().querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Try again'),
      ) as HTMLButtonElement
    ).click();
    await settle();
    list().flush(page([]));
  });

  it('links to the new-account form', async () => {
    await open('/users', []);
    const link = element().querySelector('a[href="/users/new"]');
    expect(link?.textContent).toContain('New account');
  });
});
