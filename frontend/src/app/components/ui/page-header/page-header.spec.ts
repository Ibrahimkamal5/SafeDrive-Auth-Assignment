import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageHeader } from './page-header';

@Component({
  imports: [PageHeader],
  template: `<app-page-header title="Vehicles" subtitle="Every vehicle in the fleet">
    <button class="btn btn-primary">New vehicle</button>
  </app-page-header>`,
})
class Host {}

describe('PageHeader', () => {
  it('shows the title as the page heading, the subtitle and the actions', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toBe('Vehicles');
    expect(element.querySelector('p')?.textContent).toBe('Every vehicle in the fleet');
    expect(element.querySelector('.page-header-actions button')?.textContent).toContain(
      'New vehicle',
    );
  });

  it('works without a subtitle', async () => {
    const fixture = TestBed.createComponent(PageHeader);
    fixture.componentRef.setInput('title', 'Trips');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('p')).toBeNull();
  });
});
