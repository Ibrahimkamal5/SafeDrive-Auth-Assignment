import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UserDto } from '../models/user.models';
import { UsersApi } from './users';

describe('UsersApi', () => {
  let api: UsersApi;
  let http: HttpTestingController;

  const user = { id: 7, fullName: 'Omar Khalil' } as UserDto;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(UsersApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends the search, filters, sort and page as query parameters', () => {
    api
      .list({
        search: '  omar ',
        role: 'Driver',
        isActive: false,
        isLocked: true,
        sortBy: 'createdAt',
        sortDirection: 'desc',
        page: 3,
        pageSize: 10,
      })
      .subscribe();

    const req = http.expectOne((r) => r.url === '/api/users');
    expect(req.request.method).toBe('GET');
    const params = req.request.params;
    expect(params.get('search')).toBe('omar');
    expect(params.get('role')).toBe('Driver');
    expect(params.get('isActive')).toBe('false');
    expect(params.get('isLocked')).toBe('true');
    expect(params.get('sortBy')).toBe('createdAt');
    expect(params.get('sortDirection')).toBe('desc');
    expect(params.get('page')).toBe('3');
    expect(params.get('pageSize')).toBe('10');
    req.flush({ items: [], page: 3, pageSize: 10, totalCount: 0, totalPages: 0 });
  });

  it('leaves out empty values so the API uses its defaults', () => {
    api.list({ search: '   ', role: undefined }).subscribe();

    const req = http.expectOne((r) => r.url === '/api/users');
    expect(req.request.params.keys()).toEqual([]);
    req.flush({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 });
  });

  it('creates an account', () => {
    let created: UserDto | undefined;
    const body = {
      fullName: 'Omar Khalil',
      email: 'omar@safedrive.local',
      phoneNumber: '0791234567',
      role: 'Driver' as const,
      temporaryPassword: 'Temp@1234',
      licenceNumber: 'DL-1',
    };
    api.create(body).subscribe((u) => (created = u));

    const req = http.expectOne('/api/users');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush(user);
    expect(created).toEqual(user);
  });

  it('changes the role, the status and unlocks an account', () => {
    api.changeRole(7, 'SafetyManager').subscribe();
    const role = http.expectOne('/api/users/7/role');
    expect(role.request.method).toBe('PUT');
    expect(role.request.body).toEqual({ role: 'SafetyManager' });
    role.flush(user);

    api.changeStatus(7, false).subscribe();
    const status = http.expectOne('/api/users/7/status');
    expect(status.request.method).toBe('PUT');
    expect(status.request.body).toEqual({ isActive: false });
    status.flush(user);

    api.unlock(7).subscribe();
    const unlock = http.expectOne('/api/users/7/unlock');
    expect(unlock.request.method).toBe('POST');
    unlock.flush(user);
  });
});
