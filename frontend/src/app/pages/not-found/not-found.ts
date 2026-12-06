import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../components/ui/icon/icon';

/** Shown for any URL that does not match a route. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, Icon],
  templateUrl: './not-found.html',
  styleUrl: './not-found.css',
})
export class NotFound {}
