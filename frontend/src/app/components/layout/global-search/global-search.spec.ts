import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Role } from '../../../models/user.models';
import { SEARCH_DEBOUNCE_MS, GlobalSearch } from './global-search';

const STORAGE_KEY = 'safedrive.session';

function signIn(role: Role): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      token: 't',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      user: {
        id: 7,
        fullName: 'Test User',
        email: 't@safedrive.local',
        role,
        photoUrl: null,
        mustChangePassword: false,
      },
    }),
  );
}

const RESULT = {
  drivers: [
    {
      id: 3,
      fullName: 'Omar Khalil',
      email: 'omar@safedrive.local',
      licenceNumber: 'DL-112093',
      riskLevel: 'High',
    },
  ],
  trips: [
    {
      id: 1312,
      driverName: 'Omar Khalil',
      plateNumber: 'JO-1234',
      startedAt: '2026-12-06T08:00:00Z',
      status: 'Completed',
      score: 71,
    },
  ],
  vehicles: [{ id: 8, plateNumber: 'JO-1234', model: 'Toyota Hiace', type: 'Van' }],
};

describe('GlobalSearch (#82)', () => {
  let fixture: ComponentFixture<GlobalSearch>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  async function setup(role: Role): Promise<void> {
    signIn(role);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true) as unknown as ReturnType<typeof vi.fn>;
    fixture = TestBed.createComponent(GlobalSearch);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    vi.useFakeTimers();
  }

  const input = () => element.querySelector('input')!;
  async function type(text: string): Promise<void> {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
  }
  function key(name: string): void {
    input().dispatchEvent(new KeyboardEvent('keydown', { key: name }));
  }
  const options = () => Array.from(element.querySelectorAll<HTMLElement>('[role="option"]'));

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('waits for two characters and a pause before searching', async () => {
    await setup('SafetyManager');
    await type('o');
    http.expectNone(() => true);
    await type('om');
    const req = http.expectOne((r) => r.url === '/api/search');
    expect(req.request.params.get('q')).toBe('om');
  });

  it('groups the results and labels them for the role', async () => {
    await setup('SafetyManager');
    await type('omar');
    http.expectOne((r) => r.url === '/api/search').flush(RESULT);
    fixture.detectChanges();
    expect(Array.from(element.querySelectorAll('.group')).map((g) => g.textContent)).toEqual([
      'Drivers',
      'Trips',
      'Vehicles',
    ]);
    expect(options().map((o) => o.querySelector('.option-title')?.textContent)).toEqual([
      'Omar Khalil',
      'Trip #1312 · JO-1234',
      'JO-1234',
    ]);
    expect(options()[0]!.querySelector('app-risk-badge')?.textContent).toContain('High');
    expect(options()[1]!.querySelector('.option-detail')?.textContent).toBe(
      'Omar Khalil · Score 71',
    );
  });

  it('moves with the arrow keys and opens with Enter', async () => {
    await setup('SafetyManager');
    await type('omar');
    http.expectOne((r) => r.url === '/api/search').flush(RESULT);
    fixture.detectChanges();
    expect(options()[0]!.getAttribute('aria-selected')).toBe('true');
    key('ArrowDown');
    fixture.detectChanges();
    expect(options()[1]!.getAttribute('aria-selected')).toBe('true');
    key('Enter');
    expect(navigate).toHaveBeenCalledWith(['/trips/1312'], { queryParams: undefined });
  });

  it("sends a Safety Manager to a vehicle's trips and an Admin to the vehicles page", async () => {
    await setup('SafetyManager');
    await type('JO-12');
    http.expectOne((r) => r.url === '/api/search').flush(RESULT);
    fixture.detectChanges();
    options()[2]!.click();
    expect(navigate).toHaveBeenCalledWith(['/trips'], { queryParams: { vehicleId: 8 } });

    TestBed.resetTestingModule();
    vi.useRealTimers();
    await setup('Admin');
    await type('JO-12');
    http.expectOne((r) => r.url === '/api/search').flush(RESULT);
    fixture.detectChanges();
    options()[2]!.click();
    expect(navigate).toHaveBeenCalledWith(['/vehicles'], { queryParams: { search: 'JO-1234' } });
  });

  it('tells a driver it searches their trips, and says when nothing matches', async () => {
    await setup('Driver');
    expect(input().placeholder).toBe('Search my trips…');
    await type('zzz');
    http.expectOne((r) => r.url === '/api/search').flush({ drivers: [], trips: [], vehicles: [] });
    fixture.detectChanges();
    expect(element.querySelector('.state')?.textContent).toContain('No results for “zzz”.');
  });

  it('shows the API error message', async () => {
    await setup('Admin');
    await type('omar');
    http
      .expectOne((r) => r.url === '/api/search')
      .flush(
        { title: 'Bad request', detail: 'Search text must be between 2 and 100 characters.' },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();
    expect(element.querySelector('.state.error')?.textContent).toContain(
      'Search text must be between 2 and 100 characters.',
    );
  });

  it('closes with Escape and opens with the "/" key', async () => {
    await setup('Admin');
    await type('omar');
    http.expectOne((r) => r.url === '/api/search').flush(RESULT);
    fixture.detectChanges();
    key('Escape');
    fixture.detectChanges();
    expect(element.querySelector('[role="listbox"]')).toBeNull();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    fixture.detectChanges();
    expect(document.activeElement).toBe(input());
    expect(element.querySelector('[role="listbox"]')).toBeTruthy();
  });
});
