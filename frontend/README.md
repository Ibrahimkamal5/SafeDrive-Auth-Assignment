# Frontend — SafeDrive Web

Angular 22 · standalone components · signals · Reactive Forms · HTTP interceptor · route guards ·
@microsoft/signalr · Leaflet · ng2-charts

## Run locally

Requirements: Node.js 22.22+ or 24.15+ (`node -v`), and the API running with the `https` profile
(`https://localhost:7001`, see [`../backend/README.md`](../backend/README.md)).

```bash
cd frontend
npm install        # first time, and after package.json changes
npm start          # http://localhost:4200 (opens the browser)
```

`npm start` runs `ng serve` with **`proxy.conf.json`**: requests to `/api`, `/uploads`, `/openapi` and `/hubs`
(SignalR, WebSockets included) are forwarded to `https://localhost:7001`. The app therefore calls relative
URLs such as `/api/auth/login`; there is no CORS setup and the browser never sees the API certificate.

| Command | What it does |
|---|---|
| `npm start` | Development server with the API proxy |
| `npm test` | Unit tests (Vitest) in watch mode |
| `npm run test:ci` | Unit tests once, for scripts |
| `npm run build` | Production build into `dist/safedrive-web` |

## Structure

```
src/app/
├── core/          singletons used everywhere
│   ├── models/        TypeScript shapes of the API (match docs/API-CONTRACT.md)
│   └── http/          apiErrorMessage() for ProblemDetails errors, interceptors (#6)
├── layout/        shell (navbar + page frame)
├── shared/        reusable components, pipes and directives
└── features/      one lazy-loaded folder per feature: home, users, vehicles, trips, live, disputes,
                   coaching, dashboard, profile
src/environments/  apiBaseUrl (empty = same origin through the proxy)
```

## Conventions

- **Standalone components and signals** (`signal`, `computed`); new control flow (`@if`, `@for`).
- **One folder per feature**, loaded lazily from `app.routes.ts` with `loadComponent` / `loadChildren`.
- **API calls** go through a service in the feature (`features/vehicles/vehicles.service.ts`) and use the
  models in `core/models`. Prefix URLs with `environment.apiBaseUrl`.
- **Errors**: show `apiErrorMessage(error)`; it reads `detail`, the validation `errors` map or `title` from the
  API's ProblemDetails body, and explains when the server cannot be reached.
- **Photos**: the API returns paths such as `/uploads/users/<id>.png`; build the URL with
  `apiUrl(environment.apiBaseUrl, photoUrl)`.
- **Dates** arrive in UTC; format them with Angular's `date` pipe for display.
- Shared styles and design tokens (`--color-primary`, `--space-4`, `.card`, `.btn`) are in `src/styles.scss`.
