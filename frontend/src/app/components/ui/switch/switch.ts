import { Component, input, model } from '@angular/core';

/**
 * An on/off switch (#79), for example the Active status of a user or a score rule.
 * The page decides what a change does; set `disabled` while the API call runs.
 *
 *   <app-switch [checked]="user.isActive" label="Active" (checkedChange)="setActive(user, $event)" />
 */
@Component({
  selector: 'app-switch',
  templateUrl: './switch.html',
  styleUrl: './switch.css',
})
export class Switch {
  readonly checked = model(false);
  /** Visible text next to the switch; also its accessible name. */
  readonly label = input<string>();
  /** Accessible name when no visible label is shown. */
  readonly ariaLabel = input<string>();
  readonly disabled = input(false);

  protected toggle(): void {
    if (!this.disabled()) {
      this.checked.set(!this.checked());
    }
  }
}
