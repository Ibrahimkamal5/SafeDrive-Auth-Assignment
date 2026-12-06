import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SearchApi } from './search';

describe('SearchApi', () => {
  it('sends the trimmed text as q', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    let drivers = -1;
    TestBed.inject(SearchApi)
      .search('  omar ')
      .subscribe((r) => (drivers = r.drivers.length));
    const req = http.expectOne((r) => r.url === '/api/search');
    expect(req.request.params.get('q')).toBe('omar');
    req.flush({ drivers: [{ id: 1 }], trips: [], vehicles: [] });
    expect(drivers).toBe(1);
  });
});
