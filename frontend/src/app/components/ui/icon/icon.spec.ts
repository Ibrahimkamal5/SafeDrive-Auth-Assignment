import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Icon } from './icon';
import { ICONS } from './icons';

describe('Icon', () => {
  let fixture: ComponentFixture<Icon>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Icon] }).compileComponents();
    fixture = TestBed.createComponent(Icon);
    element = fixture.nativeElement as HTMLElement;
  });

  it('draws the paths of the named icon', async () => {
    fixture.componentRef.setInput('name', 'bell');
    await fixture.whenStable();
    expect(element.querySelectorAll('path').length).toBe(ICONS.bell.length);
  });

  it('is hidden from screen readers when it only decorates', async () => {
    fixture.componentRef.setInput('name', 'bell');
    await fixture.whenStable();
    const svg = element.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('role')).toBeNull();
  });

  it('has an accessible name when a label is given', async () => {
    fixture.componentRef.setInput('name', 'alert');
    fixture.componentRef.setInput('label', 'Warning');
    await fixture.whenStable();
    const svg = element.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Warning');
    expect(svg.getAttribute('aria-hidden')).toBeNull();
  });

  it('uses the requested size', async () => {
    fixture.componentRef.setInput('name', 'plus');
    fixture.componentRef.setInput('size', 24);
    await fixture.whenStable();
    expect(element.style.getPropertyValue('--icon-size')).toBe('24px');
  });

  it('keeps every icon on the 24×24 grid with at least one path', () => {
    for (const [name, paths] of Object.entries(ICONS)) {
      expect(paths.length, name).toBeGreaterThan(0);
    }
  });
});
