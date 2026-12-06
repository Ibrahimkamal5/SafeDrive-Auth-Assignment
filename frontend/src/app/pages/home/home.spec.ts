import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('should create', () => {
    http.expectOne('/openapi/v1.json').flush({});
    expect(component).toBeTruthy();
  });

  it('shows the API as connected', async () => {
    http.expectOne('/openapi/v1.json').flush({ info: { title: 'SafeDrive API', version: 'v1' } });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Connected to SafeDrive API v1');
  });

  it('shows a clear message when the API is down', async () => {
    http.expectOne('/openapi/v1.json').error(new ProgressEvent('error'), { status: 0 });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Cannot reach the server');
    expect(fixture.nativeElement.querySelector('button')?.textContent).toContain('Try again');
  });
});
