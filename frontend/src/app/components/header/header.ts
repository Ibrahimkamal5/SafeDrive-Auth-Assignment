import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { environment } from '../../../environments/environment';
import { apiUrl } from '../../helpers/api-error';
import { navLinksFor } from '../../helpers/navigation';
import { ROLE_LABELS } from '../../models/user.models';
import { Auth } from '../../services/auth';

/**
 * Top navigation bar (Bootstrap navbar) with the signed-in user's menu. It shows only the links the user's role
 * may open (FR-04); the same role lists protect the routes.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  protected readonly auth = inject(Auth);

  private readonly links = computed(() =>
    this.auth.mustChangePassword() ? [] : navLinksFor(this.auth.role()),
  );
  protected readonly mainLinks = computed(() => this.links().filter((link) => !link.group));
  protected readonly manageLinks = computed(() =>
    this.links().filter((link) => link.group === 'manage'),
  );

  protected readonly roleLabel = computed(() => {
    const role = this.auth.role();
    return role ? ROLE_LABELS[role] : '';
  });

  protected readonly photo = computed(() =>
    apiUrl(environment.apiBaseUrl, this.auth.user()?.photoUrl),
  );

  protected readonly initials = computed(() =>
    (this.auth.user()?.fullName ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join(''),
  );

  protected logout(): void {
    this.auth.logout();
  }
}
