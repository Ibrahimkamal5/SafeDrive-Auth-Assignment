import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Home } from './home';

describe('Home', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shows the API as connected', async () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    http.expectOne('/openapi/v1.json').flush({ info: { title: 'SafeDrive API', version: 'v1' } });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Connected to SafeDrive API v1');
  });

  it('shows a clear message when the API is down', async () => {
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    http.expectOne('/openapi/v1.json').error(new ProgressEvent('error'), { status: 0 });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Cannot reach the server');
  });
});
