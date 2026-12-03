import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ComingSoon } from './coming-soon';

describe('ComingSoon', () => {
  let fixture: ComponentFixture<ComingSoon>;
  let element: HTMLElement;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ComingSoon],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(ComingSoon);
    element = fixture.nativeElement as HTMLElement;
  });

  it('shows the page name and its ticket', async () => {
    fixture.componentRef.setInput('heading', 'Vehicles');
    fixture.componentRef.setInput('ticket', 'FR-07');
    await fixture.whenStable();
    expect(element.querySelector('h1')?.textContent).toContain('Vehicles');
    expect(element.textContent).toContain('Planned in FR-07.');
  });

  it('works without a ticket', async () => {
    await fixture.whenStable();
    expect(element.querySelector('h1')?.textContent).toContain('This page');
    expect(element.textContent).not.toContain('Planned in');
  });
});
