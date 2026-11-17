# Backend — SafeDrive API

ASP.NET Core Web API · EF Core (Npgsql) · PostgreSQL · JWT · SignalR · Hangfire

Planned structure:

```
backend/
├── SafeDrive.Api/          # Controllers → Services → EF DbContext, DTOs, SignalR hub, Hangfire jobs
└── SafeDrive.Simulator/    # .NET console app that simulates the vehicle tracking device
```

Settings: copy `appsettings.Example.json` to `appsettings.Development.json` and fill in your own
connection string, JWT key and SMTP settings. Never commit real secrets.
