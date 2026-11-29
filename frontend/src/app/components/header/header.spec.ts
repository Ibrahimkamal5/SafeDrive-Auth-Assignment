import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Header } from './header';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the logo and the brand name', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('img')?.getAttribute('src')).toBe('images/logo.svg');
    expect(element.querySelector('.navbar-brand')?.textContent).toContain('SafeDrive');
  });

  it('has a Home link', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector('a.nav-link');
    expect(link?.textContent?.trim()).toBe('Home');
    expect(link?.getAttribute('href')).toBe('/');
  });
});
