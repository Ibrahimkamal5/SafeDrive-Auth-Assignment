# Frontend — SafeDrive Web

Angular · Reactive Forms · HTTP interceptor · route guards · @microsoft/signalr · Leaflet · ng2-charts

Planned structure:

```
frontend/src/app/
├── core/       # auth service, JWT interceptor, guards
├── shared/     # shared components, pipes, models
└── features/   # one lazy-loaded folder per feature (users, vehicles, trips, live, disputes, coaching, dashboard)
```
