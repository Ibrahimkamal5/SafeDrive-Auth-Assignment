import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Top navigation bar (Bootstrap navbar). Role-based links and the user menu arrive with #6 and #7. */
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {}
