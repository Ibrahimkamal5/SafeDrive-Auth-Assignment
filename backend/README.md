# Backend — SafeDrive API

ASP.NET Core Web API (.NET 10) · EF Core (Npgsql) · PostgreSQL · JWT · SignalR · Hangfire

## Solution layout (Onion Architecture)

```
backend/
├── SafeDrive04.slnx          open this in Visual Studio
├── SafeDrive.Core/           CENTER — no project references, no frameworks
│   ├── Entities/                 domain classes (User, Trip, DrivingEvent, ...)
│   ├── Enums/                    TripStatus, Severity, ReviewStatus, ...
│   ├── DTOs/                     request / response shapes, one folder per feature
│   ├── Interfaces/
│   │   ├── Repositories/         ITripRepository, IUnitOfWork, ...   (implemented in Infra)
│   │   ├── Services/             ITripService, IScoringService, ...  (used by the API)
│   │   └── External/             IEmailSender, IFileStorage, ITokenService, IRealtimeNotifier
│   ├── Services/                 business rules + status workflows   (SERVICE LAYER)
│   ├── Jobs/                     nightly recalculation, weekly scorecard
│   ├── Exceptions/               NotFound, BadRequest, Conflict, Forbidden
│   └── Common/                   PagedResult, query parameters
│
├── SafeDrive.Infra/          references Core only                    (REPOSITORY LAYER)
│   ├── Data/                     AppDbContext, Configurations/ (Fluent API), Seed/
│   ├── Repositories/             EF Core implementations of the Core repository interfaces
│   └── External/                 Email (MailKit), Storage (files), Security (JWT, hashing), Reports (Excel, PDF)
│
└── SafeDrive.API/            references Core + Infra                 (API LAYER)
    ├── Controllers/              HTTP endpoints, [Authorize(Roles = ...)]
    ├── Hubs/                     SafetyHub (SignalR)
    ├── Middleware/               global exception handler -> ProblemDetails
    ├── Extensions/               Dependency Injection wiring, Swagger, JWT
    ├── Filters/                  Hangfire dashboard: Admin only
    └── wwwroot/uploads/          uploaded photos (content not committed)
```

The driving simulator console app (`SafeDrive.Simulator`) is added later under issue #15.

**Request flow:** `Client → Controller → IService (Core) → IRepository (Core) → Repository (Infra) → PostgreSQL`

**Rules**

- Controllers never use `AppDbContext` directly.
- `SafeDrive.Core` never references `SafeDrive.Infra` or ASP.NET Core.
- Status changes (trip, event review, coaching) happen only in the service layer and return
  `400 Bad Request` for transitions that are not allowed.
- Every service and repository is registered in `SafeDrive.API/Extensions/ServiceCollectionExtensions.cs`.

## Run locally

1. Install the .NET 10 SDK, PostgreSQL and pgAdmin.
2. Open `backend/SafeDrive04.slnx` in Visual Studio.
3. Right-click `SafeDrive.API` → **Manage User Secrets**, and paste the settings from
   `SafeDrive.API/appsettings.Example.json` with your own values (connection string, JWT key, SMTP).
   Never put real secrets in `appsettings.json` and never commit them.
4. Set `SafeDrive.API` as the startup project, choose the `https` profile and press **F5**.
5. API: `https://localhost:7001` · OpenAPI document: `/openapi/v1.json`
   (Swagger UI with the JWT **Authorize** button is added under issue #1).

The database is created by EF Core Code First migrations (issue #2). The SQL scripts in
[`../database`](../database) are the reference design that the migrations must match.
