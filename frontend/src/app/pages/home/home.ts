import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Icon } from '../../components/ui/icon/icon';
import { Panel } from '../../components/ui/panel/panel';
import { apiErrorMessage } from '../../helpers/api-error';
import { Auth } from '../../services/auth';

type ApiState =
  | { kind: 'checking' }
  | { kind: 'online'; title: string; version: string }
  | { kind: 'offline'; message: string };

interface OpenApiInfo {
  info?: { title?: string; version?: string };
}

/**
 * Start page: what SafeDrive does, a way in (sign in, or the user's home page) and whether the Angular app can
 * reach the API.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, Icon, Panel],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly auth = inject(Auth);

  protected readonly api = signal<ApiState>({ kind: 'checking' });

  ngOnInit(): void {
    this.checkApi();
  }

  protected checkApi(): void {
    this.api.set({ kind: 'checking' });
    // The OpenAPI document is the one public endpoint, so it works before login.
    this.http.get<OpenApiInfo>(`${environment.apiBaseUrl}/openapi/v1.json`).subscribe({
      next: (doc) =>
        this.api.set({
          kind: 'online',
          title: doc.info?.title ?? 'SafeDrive API',
          version: doc.info?.version ?? '',
        }),
      error: (err) => this.api.set({ kind: 'offline', message: apiErrorMessage(err) }),
    });
  }
}
