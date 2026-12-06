import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Panel } from './panel';

@Component({
  imports: [Panel],
  template: `<app-panel title="Recent trips" subtitle="Last 7 days" [flush]="true">
    <a panel-actions href="/trips">View all</a>
    <p class="content">Body</p>
    <span panel-footer>Footer</span>
  </app-panel>`,
})
class Host {}

describe('Panel', () => {
  it('places the title, actions, body and footer', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h2')?.textContent).toBe('Recent trips');
    expect(element.querySelector('.panel-header p')?.textContent).toBe('Last 7 days');
    expect(element.querySelector('.panel-actions a')?.textContent).toBe('View all');
    expect(element.querySelector('.panel-body .content')?.textContent).toBe('Body');
    expect(element.querySelector('.panel-footer')?.textContent).toContain('Footer');
    expect(element.querySelector('app-panel')?.classList).toContain('flush');
  });

  it('has no header without a title', async () => {
    const fixture = TestBed.createComponent(Panel);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.panel-header')).toBeNull();
  });
});
