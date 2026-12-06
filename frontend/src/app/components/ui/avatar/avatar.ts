import { Component, computed, input, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { apiUrl } from '../../../helpers/api-error';
import { avatarColor, initials } from '../../../helpers/format';

/**
 * A person's photo, or their initials on a colour picked from their name (#79).
 *
 *   <app-avatar [name]="user.fullName" [photoUrl]="user.photoUrl" [size]="36" />
 */
@Component({
  selector: 'app-avatar',
  templateUrl: './avatar.html',
  styleUrl: './avatar.css',
  host: { '[style.--avatar-size.px]': 'size()' },
})
export class Avatar {
  readonly name = input<string | null | undefined>('');
  /** A path from the API ("/uploads/users/3.png") or a full URL. */
  readonly photoUrl = input<string | null | undefined>(null);
  readonly size = input(36);

  /** Set when the photo fails to load, so the initials show instead of a broken image. */
  protected readonly failed = signal(false);

  protected readonly src = computed(() =>
    this.failed() ? null : apiUrl(environment.apiBaseUrl, this.photoUrl()),
  );
  protected readonly letters = computed(() => initials(this.name()) || '?');
  protected readonly color = computed(() => avatarColor(this.name()));
}
