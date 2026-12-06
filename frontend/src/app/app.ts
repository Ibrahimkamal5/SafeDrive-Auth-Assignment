import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from './components/footer/footer';
import { Header } from './components/header/header';
import { LiveMonitoring } from './services/live-monitoring';

/**
 * Root component: the page layout (header, routed page, footer) lives in app.html.
 * Injecting LiveMonitoring here opens the live connection as soon as an Admin or Safety Manager signs in (FR-19).
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly liveMonitoring = inject(LiveMonitoring);
}
