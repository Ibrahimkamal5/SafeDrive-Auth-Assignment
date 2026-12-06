import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Badge } from './badge';

@Component({
  imports: [Badge],
  template: `<app-badge tone="danger" [dot]="true">Locked</app-badge><app-badge>Plain</app-badge>`,
})
class Host {}

describe('Badge', () => {
  it('shows its text with the tone class and an optional dot', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const [locked, plain] = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('app-badge'),
    );
    expect(locked!.textContent).toContain('Locked');
    expect(locked!.classList).toContain('tone-danger');
    expect(locked!.querySelector('.dot')).not.toBeNull();
    expect(plain!.classList).toContain('tone-neutral');
    expect(plain!.querySelector('.dot')).toBeNull();
  });
});
