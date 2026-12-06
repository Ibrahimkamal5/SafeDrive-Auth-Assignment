import { Component, computed, input } from '@angular/core';
import { ICONS, IconName } from './icons';

/**
 * An outline icon from the SafeDrive set (#79). Icons inherit the text colour.
 *
 *   <app-icon name="bell" />                          decorative (hidden from screen readers)
 *   <app-icon name="alert" label="Warning" />          meaningful: read out as "Warning"
 */
@Component({
  selector: 'app-icon',
  templateUrl: './icon.html',
  styleUrl: './icon.css',
  host: { '[style.--icon-size.px]': 'size()' },
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(18);
  /** Accessible name; leave empty when the icon only decorates text next to it. */
  readonly label = input<string>();
  readonly strokeWidth = input(2);

  protected readonly paths = computed(() => ICONS[this.name()] ?? []);
}
