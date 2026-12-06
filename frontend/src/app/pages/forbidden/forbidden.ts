import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../components/ui/icon/icon';
import { Auth } from '../../services/auth';

/** Shown when a signed-in user opens a page their role cannot use (FR-04). */
@Component({
  selector: 'app-forbidden',
  imports: [RouterLink, Icon],
  templateUrl: './forbidden.html',
  styleUrl: './forbidden.css',
})
export class Forbidden {
  protected readonly auth = inject(Auth);
}
