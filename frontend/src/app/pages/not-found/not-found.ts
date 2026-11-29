import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Shown for any URL that does not match a route. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  templateUrl: './not-found.html',
  styleUrl: './not-found.css',
})
export class NotFound {}
