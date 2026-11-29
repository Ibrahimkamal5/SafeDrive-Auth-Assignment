import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <main class="centered">
      <div class="card">
        <p class="code">404</p>
        <h1>Page not found</h1>
        <p class="muted">The page you are looking for does not exist.</p>
        <a class="btn" routerLink="/">Back to home</a>
      </div>
    </main>
  `,
  styles: `
    .centered { min-height: 100vh; display: grid; place-items: center; padding: var(--space-6); }
    .card { text-align: center; max-width: 420px; }
    .code { margin: 0; font-size: 3rem; font-weight: 700; color: var(--color-primary); }
    h1 { margin: var(--space-2) 0; }
  `,
})
export class NotFound {}
