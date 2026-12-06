import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EmptyState } from './empty-state';

@Component({
  imports: [EmptyState],
  template: `<app-empty-state
    icon="vehicles"
    title="No vehicles yet"
    message="Add the first vehicle."
  >
    <button class="btn btn-primary">New vehicle</button>
  </app-empty-state>`,
})
class Host {}

describe('EmptyState', () => {
  it('shows the title, the message and the action', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.empty-title')?.textContent).toBe('No vehicles yet');
    expect(element.querySelector('.empty-message')?.textContent).toBe('Add the first vehicle.');
    expect(element.querySelector('.empty-actions button')?.textContent).toContain('New vehicle');
  });
});
