# Backend — SafeDrive API

ASP.NET Core Web API (.NET 10) · EF Core (Npgsql) · PostgreSQL · JWT · SignalR · Hangfire

**API contract** (rules for every endpoint, implemented and planned endpoints per owner):
[`docs/API-CONTRACT.md`](../docs/API-CONTRACT.md). Update it in the same pull request when you add an endpoint.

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
│   └── External/                 Email (SMTP / .eml pickup), Storage (files), Security (JWT, hashing), Reports (Excel, PDF)
│
├── SafeDrive.API/            references Core + Infra                 (API LAYER)
    ├── Controllers/              HTTP endpoints, [Authorize(Roles = ...)]
    ├── Hubs/                     SafetyHub (SignalR)
    ├── Middleware/               global exception handler -> ProblemDetails
    ├── Extensions/               Dependency Injection wiring, Swagger, JWT
    ├── Filters/                  Hangfire dashboard: Admin only
│   └── wwwroot/uploads/          uploaded photos (content not committed)
│
├── SafeDrive.Simulator/      console app that drives a trip through the API (brief §6.1)
│
└── SafeDrive.Tests/          xUnit unit tests for the business rules in Core (no database)
```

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
3. Right-click `SafeDrive.API` → **Manage User Secrets** and paste your local settings
   (use `SafeDrive.API/appsettings.Example.json` as the template). The minimum to start the API is:

   ```json
   {
     "ConnectionStrings": {
       "DefaultConnection": "Host=localhost;Port=5432;Database=safedrive;Username=postgres;Password=YOUR_PASSWORD"
     },
     "Jwt": {
       "Key": "A_LONG_RANDOM_SECRET_OF_AT_LEAST_32_CHARACTERS"
     },
     "PasswordReset": {
       "FrontendBaseUrl": "http://localhost:4200"
     }
   }
   ```

   Secrets stay on your machine (the project has a shared `UserSecretsId`), never in `appsettings.json`.
4. Set `SafeDrive.API` as the startup project, choose the `https` profile and press **F5**.
   On startup the API applies all pending migrations, so the `safedrive` database and its tables are
   created automatically together with the reference data (3 roles, 5 score rules), the demo accounts and
   eight weeks of demo history (trips, events, disputes, coaching sessions, score history; see the main README).
5. The browser opens **Swagger UI** at `https://localhost:7001/swagger`
   (OpenAPI document: `/openapi/v1.json`). To call protected endpoints, log in, copy the token,
   click **Authorize** and paste it — Swagger then sends `Authorization: Bearer <token>` on every request.

## Unit tests

`SafeDrive.Tests` covers the business rules that need no database: trip score (FR-15), distance-weighted
driver score and rounding (FR-16), risk levels and their boundaries (FR-17), Sunday-based weeks for the charts
(FR-25) and the High-risk notifications of the background jobs (FR-24). Run them from Visual Studio's Test
Explorer or with:

```
cd backend
dotnet test SafeDrive04.slnx
```

## Cross-origin requests (CORS)

In development the Angular dev server proxies `/api`, `/hubs` and `/uploads` to the API, so the browser sees a single
origin. When the frontend is hosted on another origin, list it under `Cors:AllowedOrigins` (default:
`http://localhost:4200`); every other origin is refused. Credentials are allowed for SignalR, and
`Content-Disposition` is exposed so report downloads keep their file name.

## Authentication (JWT)

- `POST /api/auth/login` with e-mail and password returns `{ token, expiresAt, user }` (FR-02).
- Every other endpoint requires `Authorization: Bearer <token>`; without a valid token the API answers **401**.
  This is the default for all controllers — mark an action `[AllowAnonymous]` only if it must be public.
- Restrict by role with `[Authorize(Roles = RoleNames.Admin)]` or `[Authorize(Roles = RoleNames.Staff)]`
  (`SafeDrive.Core/Common/RoleNames.cs`).
- Read the current user in a controller with `User.GetUserId()` (`Extensions/ClaimsPrincipalExtensions.cs`).
- Token claims: `sub` (user id), `email`, `name`, `role`, `must_change_password`. Lifetime: `Jwt:ExpiresMinutes`.
- Passwords are hashed with PBKDF2 (ASP.NET Core Identity `PasswordHasher`); deactivated accounts get **403**.
- Public registration creates a Driver account, while account recovery stores only a SHA-256 hash of a random
  single-use reset token. Links expire after 15 minutes and are sent by SMTP (`Smtp:Host`) or written as `.eml`
  files to `Smtp:PickupDirectory` in development. Configure `PasswordReset:FrontendBaseUrl` for the frontend origin.
- To deliver reset emails through Gmail, enable 2-Step Verification and create a Google App Password. From the
  `backend` folder, store the settings in User Secrets (never in the repository), replacing the two placeholders:

  ```powershell
  dotnet user-secrets set "Smtp:Host" "smtp.gmail.com" --project SafeDrive.API
  dotnet user-secrets set "Smtp:Port" "587" --project SafeDrive.API
  dotnet user-secrets set "Smtp:EnableSsl" "true" --project SafeDrive.API
  dotnet user-secrets set "Smtp:From" "YOUR_GMAIL_ADDRESS" --project SafeDrive.API
  dotnet user-secrets set "Smtp:Username" "YOUR_GMAIL_ADDRESS" --project SafeDrive.API
  dotnet user-secrets set "Smtp:Password" "YOUR_GOOGLE_APP_PASSWORD" --project SafeDrive.API
  ```

  Restart the API after setting these values. The address used in `From` and `Username` should be the Gmail
  account that created the App Password.
- **Account lockout** (`SafeDrive.Core/Common/LoginLockout.cs`): three consecutive wrong passwords lock the account
  and the login answers **403**, even with the correct password. Drivers and Safety Managers stay locked until an
  Admin calls `POST /api/users/{id}/unlock`; an Admin account unlocks itself after 15 minutes so the system always
  keeps an administrator. Active Admins receive an "Account locked" notification, and a successful login resets
  the count. An unknown e-mail keeps the generic **401**, so the endpoint does not reveal which e-mails exist.
- Errors use RFC 7807 ProblemDetails. Services throw `NotFoundException`, `BadRequestException`,
  `ConflictException`, `ForbiddenException` or `UnauthorizedException` (`SafeDrive.Core/Exceptions`) and
  `GlobalExceptionHandler` turns them into 404 / 400 / 409 / 403 / 401.

Demo logins are listed in the root [`README.md`](../README.md#demo-logins).

## User accounts and temporary passwords (FR-01)

- `POST /api/users` (Admin only) creates an account with full name, e-mail, phone, role and a temporary password.
  E-mail is unique (**409** if taken). Drivers may also get a licence number (unique) and a join date (defaults to today).
- New accounts have `MustChangePassword = true`. After logging in with the temporary password the user calls
  `POST /api/auth/change-password` with the current and the new password, and receives a **new token**.
- Until then the token carries `must_change_password = true` and every endpoint answers
  **403 "Password change required"**, except `GET /api/auth/me` and `POST /api/auth/change-password`.
  This is enforced globally by `Filters/PasswordChangeRequiredFilter.cs`; to let such a user call another
  action, mark it `[AllowPendingPasswordChange]`.
- Password rule (`SafeDrive.Core/Common/PasswordPolicy.cs`): 8-100 characters with an upper-case letter,
  a lower-case letter and a digit.
- A unique-index violation that slips past the service checks is also returned as **409** by `GlobalExceptionHandler`.

## User management (FR-06)

All endpoints are Admin only.

| Endpoint | What it does |
|---|---|
| `GET /api/users` | Paged list. Query: `search` (name, e-mail or phone), `role`, `isActive`, `isLocked`, `sortBy` (`name`, `email`, `role`, `createdAt`, `score`), `sortDirection` (`asc` / `desc`), `page`, `pageSize` (max 100) |
| `GET /api/users/{id}` | One account |
| `PUT /api/users/{id}/role` | `{ "role": "SafetyManager" }`. Moving a driver to another role clears the driver-only fields; trips stay in history |
| `PUT /api/users/{id}/status` | `{ "isActive": false }` deactivates, `true` reactivates |
| `POST /api/users/{id}/unlock` | Unlocks an account locked after three failed logins and clears the count |

Rules: an Admin cannot change their own role or deactivate their own account (**400**), and the system always
keeps at least one active Admin (**409**). A deactivated user gets **403** at login.

**Tokens are re-checked on every request** (`AuthenticationExtensions.RejectStaleTokensAsync`): if the account
was deactivated or its role changed after the token was issued, the request gets **401** and the client must log
in again. This costs one primary-key lookup per request.

**Paging for every list:** inherit the query class from `Core/Common/PagedQuery` (`page`, `pageSize`) and return
`Core/Common/PagedResult<T>` (`items`, `page`, `pageSize`, `totalCount`, `totalPages`, `hasNextPage`,
`hasPreviousPage`). Break ties by `Id` in the same direction as the sort so pages never overlap and `desc` is the exact reverse of `asc`.

## Score rules (FR-08)

| Endpoint | Who | What it does |
|---|---|---|
| `GET /api/score-rules` | Admin, Safety Manager | The five rules (one per event type), ordered by id |
| `GET /api/score-rules/{id}` | Admin, Safety Manager | One rule |
| `PUT /api/score-rules/{id}` | Admin | `{ "penaltyPoints": 12, "isActive": true }`, points 0 - 100 |

There is no create or delete: the five event types are fixed and seeded with the database. Saving the same
values again does not change `UpdatedAt`.

**For score calculation (FR-15):** call `IScoreRuleService.GetPenaltyTableAsync()` when a score is calculated.
It returns the current points for every event type (an inactive rule counts **0**); multiply by the severity
(Low ×1, Medium ×2, High ×3). Because the table is read at calculation time, a rule change affects only scores
calculated from then on, and trip scores already stored keep their value.

## Profile and profile photo (FR-05)

Every signed-in user (all three roles) manages their **own** profile; there is no way to reach someone else's here.

| Endpoint | What it does |
|---|---|
| `GET /api/profile` | Own account, including licence number and join date for drivers |
| `PUT /api/profile` | `{ "fullName": "...", "phoneNumber": "..." }` |
| `POST /api/profile/photo` | `multipart/form-data`, field `file`: jpg, jpeg, png or webp, max 2 MB |
| `DELETE /api/profile/photo` | Removes the photo |

E-mail, role, licence number and join date are read-only for the user. The Admin edits them with
`PUT /api/users/{id}` (`fullName`, `phoneNumber`, and for drivers `licenceNumber` and `joinedAt`): licence numbers
stay unique (**409**), a join date cannot be in the future, and driver fields on another role are rejected (**400**).
The name inside an existing token changes only at the next login, so the client should read `GET /api/profile`.

**Photos** (profiles and vehicles) go through `SafeDrive.API/Services/PhotoStorage.cs`: the content must really be a
jpg, png or webp image, the file gets a random name under `wwwroot/uploads/{users|vehicles}`, and the old file is
removed when a photo is replaced or deleted.

## Vehicles (FR-07)

Every signed-in user can read vehicles (a driver picks one to start a trip); everything else is Admin only.

| Endpoint | What it does |
|---|---|
| `GET /api/vehicles` | One page of vehicles (FR-09, see below) |
| `GET /api/vehicles/{id}` | One vehicle |
| `POST /api/vehicles` | `{ "plateNumber": "ab-1234", "model": "Toyota Hiace", "type": "Van", "year": 2022 }` -> **201** |
| `PUT /api/vehicles/{id}` | Full update, same body |
| `DELETE /api/vehicles/{id}` | **204**; **409** when the vehicle has trips (trips keep it for history and reports) |
| `POST /api/vehicles/{id}/photo` | `multipart/form-data`, field `file`: jpg, jpeg, png or webp, max 2 MB |

Rules: the plate number is stored trimmed and in upper case and is unique (**409** on a duplicate). `type` is
`Van`, `Truck` or `Car`; `year` is 1980 - 2100. A photo gets a random file name under `wwwroot/uploads/vehicles`
(served as `/uploads/vehicles/...`); the file content must really be a jpg, png or webp image, and the old file is
removed when the photo is replaced or the vehicle is deleted.

## Vehicle and driver lists (FR-09)

| Endpoint | Who | Query |
|---|---|---|
| `GET /api/vehicles` | Everyone signed in | `search` (plate or model), `type` (Van, Truck, Car), `sortBy` (plateNumber, model, year), `sortDirection`, `page`, `pageSize` |
| `GET /api/drivers` | Admin, SafetyManager | `search` (name, e-mail or licence), `riskLevel` (Low, Medium, High, NoData), `sortBy` (name, score), `sortDirection`, `page`, `pageSize` |

Both return `PagedResult<T>` (`items`, `page`, `pageSize`, `totalCount`, `totalPages`, `hasNextPage`,
`hasPreviousPage`). Search is case-insensitive and treats `%` and `_` as plain characters (`SearchPattern`).
`sortBy` and `sortDirection` accept any letter case (`[OneOf]`); an unknown value is **400**. A driver without a
score in the last 30 days has `currentScore: null` and `riskLevel: "No data"`; filter them with `riskLevel=NoData`.
Sorting by score always lists them last. Ties are broken by `Id` so pages never overlap.

## Event review and disputes (FR-20, FR-21)

Each step of the event review lifecycle (brief §5.1) is its own action; the client never sends a status.

| Endpoint | Who | From → To |
|---|---|---|
| `POST /api/events/{id}/mark-reviewed` | Safety Manager, Admin | New → Reviewed |
| `POST /api/events/{id}/dispute` `{ "reason": "..." }` | The event's driver, within 7 days | New or Reviewed → Disputed |
| `POST /api/events/{id}/accept` | Safety Manager, Admin | Disputed → **Accepted** (the event stays in the score) |
| `POST /api/events/{id}/dismiss` `{ "note": "..." }` | Safety Manager, Admin | Disputed → **Dismissed** (removed from the score) |

Any other change returns **400** with the reason; Accepted and Dismissed are final. A driver asking for another
driver's event gets **404**. A dispute notifies every active safety manager; accept and dismiss notify the driver.
Dismissing recalculates the trip score without the event (FR-15); the driver's 30-day score follows with FR-16.
The rules live in `DisputeService`; the database check constraints in `DrivingEventConfiguration` back them up.

## Driver score and risk level (FR-16, FR-17)

| Endpoint | Who | What it does |
|---|---|---|
| `POST /api/driver-scores/{driverId}/recalculate` | Admin | Recalculates one driver and returns the result (**404** for an id that is not a driver) |
| `POST /api/driver-scores/recalculate-all` | Admin | Recalculates every driver with the same 30-day window |

The score is the average of the driver's completed trips that ended in the last 30 days, weighted by distance
(a 100 km trip counts ten times a 10 km trip), rounded to 2 decimals. With no trips the score is `null` and the
risk level is "No data". Risk level: **Low** 80 and above, **Medium** 60 up to 80, **High** below 60.
The calculation lives in `DriverScoreCalculator` and `RiskLevelClassifier` (pure classes, no database), and
`DriverScoreService` saves `CurrentScore` and `RiskLevel` on the driver. `becameHighRisk` in the result lets the
nightly job (§6.2) notify safety managers when a driver turns High (FR-24).

## Score history (FR-18)

| Endpoint | Who | What it does |
|---|---|---|
| `GET /api/drivers/{driverId}/score-history?from=&to=` | Driver (own) · Staff | Daily scores, oldest first (default: the last 56 days) |

`DriverScoreService` keeps one `DriverScoreHistory` row per driver per UTC day. Every recalculation updates the
row of the day, so the history is filled by all the FR-18 triggers through the same code path:

| Trigger | How it reaches `IDriverScoreService` |
|---|---|
| Every night | `recalculate-scores` recurring job → `RecalculateAllDriversAsync` |
| An event is dismissed | fire-and-forget job → `RecalculateDriverAsync` |
| A trip ends | the trip-end endpoint (FR-12, #16) queues the same fire-and-forget job |
| An Admin | `POST /api/driver-scores/...` and `POST /api/admin/jobs/recalculate-scores` |

A driver whose score becomes "No data" has no row for that day (a row saved earlier the same day is removed).
The dashboard and scorecard charts (FR-26, FR-27) read these rows.

## Coaching sessions (FR-22, FR-23)

| Endpoint | Who | What it does |
|---|---|---|
| `POST /api/coaching-sessions` `{ driverId, scheduledAt, topic, eventIds }` | Safety Manager, Admin | Schedules a session (**201**) and notifies the driver |
| `GET /api/coaching-sessions?driverId=&status=&from=&to=&page=&pageSize=` | Driver: own · Staff: all | Paged list, ordered by `scheduledAt` |
| `GET /api/coaching-sessions/{id}` | Driver: own · Staff | One session with its linked events |
| `POST /api/coaching-sessions/{id}/reschedule` `{ scheduledAt }` | Safety Manager, Admin | New future time; notifies the driver |
| `POST /api/coaching-sessions/{id}/complete` `{ notes }` | Safety Manager, Admin | Scheduled → **Completed** (notes required) |
| `POST /api/coaching-sessions/{id}/mark-missed` | Safety Manager, Admin | Scheduled → **Missed** |

Rules (brief §5.2): a session is for an active driver, in the future, and links at least one of **that driver's**
events; dismissed events cannot be linked because they no longer count in the score. Complete and mark-missed are
allowed only once the scheduled time has started. Completed and Missed are final (**400**). A driver asking for
another driver's session gets **404**. The rules live in `CoachingSessionService`.

## Start a trip (FR-10)

| Endpoint | Who | What it does |
|---|---|---|
| `POST /api/trips` `{ "vehicleId": 1 }` | Driver | Starts a trip **In Progress** for the caller (**201**) |
| `GET /api/trips/current` | Driver | The caller's trip in progress (**200**), or **204** when there is none |

Rules (brief §3.3): the driver is always the signed-in user. An unknown vehicle is **404**. A driver can have
only **one** trip In Progress: a second start returns **409**, and the partial unique index
`UX_Trips_OneInProgressPerDriver` returns **409** too when two requests arrive at the same moment. The rules live
in `TripService`. Six demo vehicles (`SD-1001` … `SD-3002`) are added on startup (`Seed/DemoVehicles.cs`) so a
driver can start a trip on a fresh database.

## Driving events (FR-11)

| Endpoint | Who | What it does |
|---|---|---|
| `POST /api/trips/{id}/events` | Driver (own trip) | Saves one event (**201** `DrivingEventDto`, review status `New`) |

Body: `{ "type": "Speeding", "severity": "High", "speedKmh": 132.5, "latitude": 31.9539, "longitude": 35.9106,
"occurredAt": "2026-12-05T10:15:00Z" }`. `type` is Speeding, HarshBraking, HarshAcceleration, SharpTurn or PhoneUse;
`severity` is Low, Medium or High; speed 0 - 300; latitude -90 to 90; longitude -180 to 180 (**400** otherwise).
`occurredAt` is UTC and must lie within the trip: not before `startedAt`, not more than one minute ahead of the
server clock (**400**). The trip must be In Progress (**400**). A trip that does not exist or belongs to another
driver is **404**. The rules live in `TripService.AddEventAsync`, which also pushes the saved event to the live
monitoring screen (FR-19, below).

## End a trip and the trip score (FR-12, FR-15)

| Endpoint | Who | What it does |
|---|---|---|
| `POST /api/trips/{id}/end` `{ "distanceKm": 42.5 }` | Driver (own trip) | Ends the trip: **200** `TripDto` with status `Completed`, `endedAt`, `distanceKm` and `score` |

`distanceKm` is required, 0 - 10000 (**400** otherwise), rounded to 2 decimals like the column. Only a trip In
Progress can be ended (**400**); another driver's trip is **404**. The four fields (`status`, `endedAt`,
`distanceKm`, `score`) change in one save, as the `CK_Trips_Status_Consistency` check requires. The rules live in
`TripService.EndAsync`.

Trip score (`ScoringService`, FR-15): start from 100 and take off, for every event that is not Dismissed, the
penalty points of its type (current score rules, FR-08; an inactive rule is 0) times its severity (Low ×1,
Medium ×2, High ×3); the lowest score is 0. Example with the seeded rules, one High Speeding (10 × 3 = 30) and one
Medium Harsh braking (8 × 2 = 16): 100 − 46 = **54**. Dismissing an event (FR-21) recalculates the trip with the same
service. After the trip is saved, the driver's 30-day score (FR-16) is recalculated in a fire-and-forget Hangfire
job (FR-18, see "Score history" above).

## Trip list and trip details (FR-13, FR-14)

| Endpoint | Who | What it does |
|---|---|---|
| `GET /api/trips` | Everyone signed in | One page of trips (**200** `PagedResult<TripDto>`): a driver gets only their own, staff get all |
| `GET /api/trips/{id}` | Everyone signed in | One trip with all its events, oldest first (**200** `TripDetailsDto`) |

Filters (all optional, combined with AND): `driverId`, `vehicleId`, `from` / `to` (UTC days on the start time, both
included), `minScore` / `maxScore` (0 - 100; only Completed trips have a score) and `status` (`InProgress`,
`Completed`). Sort: `sortBy=startedAt` (default), `score` or `distanceKm`, `sortDirection=desc` (default) or `asc`;
trips in progress go last when sorting by score or distance. `from` after `to` or `minScore` above `maxScore` is
**400**. A driver who opens another driver's trip gets **404**. The list is projected straight into `TripDto` in
`TripRepository.SearchAsync`, so the database counts the events instead of loading them; the details load every
event with its reviewer's name.

### Driving simulator (`SafeDrive.Simulator`)

A small console app that plays the vehicle's tracking device for the demo (brief §6.1). It uses the API only:
it logs in as a driver, starts a trip (or resumes the one in progress), sends events every few seconds and ends
the trip with the distance driven. Start the API first, then from `backend/`:

```powershell
$env:SAFEDRIVE_DRIVER_PASSWORD = "<driver1's password>"
dotnet run --project SafeDrive.Simulator -- --profile risky
```

| Option | Default | |
|---|---|---|
| `--profile safe\|risky` | `safe` | safe: 5 events, every 8 - 12 s, mostly Low. risky: 15 events, every 2 - 4 s, often Medium / High |
| `--events <n>` | from the profile | 1 - 200 |
| `--delay <seconds>` | from the profile | 0 - 60, for example `--delay 1` for a quick demo |
| `--vehicle <id>` | a random vehicle | needs FR-09 for a driver to read the vehicle list; otherwise pass an id |
| `--email`, `--password` | `driver1@safedrive.local`, `SAFEDRIVE_DRIVER_PASSWORD` | asked on the console when not given |
| `--api <url>` | `http://localhost:5001` | |

The events follow a made-up route around Amman so the map markers form a path. Ctrl+C stops early and still
ends the trip, then prints the trip score.

## Live hub (SignalR: FR-19 live monitoring, #81 notifications)

| Piece | File | What it does |
|---|---|---|
| Hub | `SafeDrive.API/Hubs/SafetyHub.cs` | `/hubs/safety` for every signed-in user. Each connection joins its own group `user-{id}`; Admins and Safety Managers also join `safety-managers` |
| Publisher | `SafeDrive.API/Services/SignalRLiveEventPublisher.cs` | Implements Core's `ILiveEventPublisher`: sends `eventReceived` to `safety-managers` |
| Publisher | `SafeDrive.API/Services/SignalRNotificationPublisher.cs` | Implements Core's `INotificationPublisher`: sends `notificationCreated` to the user's own group (#81) |
| Trigger | `SafeDrive.Core/Services/TripService.cs` | After saving an event, reads the driver name and plate and publishes a `LiveEventDto` |
| Token | `SafeDrive.API/Extensions/AuthenticationExtensions.cs` | Reads `?access_token=` for `/hubs/safety` (browsers cannot set headers on WebSockets) |

- Core depends only on `ILiveEventPublisher` and `INotificationPublisher`, so the service layer knows nothing about
  SignalR (Onion rule).
- Drivers never join `safety-managers`, so they receive only their own notifications, never other drivers' events.
- `NotificationService` pushes each notification right after saving it, so the bell updates without reloading.
  A failed push is logged and never undoes the saved notification or the email.
- The event is saved before it is pushed. A failed push is logged as a warning and the driver still gets 201.
- A **High** event also notifies every active Safety Manager (FR-24, #64) through `INotificationService.NotifyRoleAsync`:
  in-app "High-severity event" with a link to `/events/{id}`, plus an email copy. A failure here is logged too.
- Enum values are sent as names (`"HarshBraking"`, `"High"`), like the REST API.
- Try it: open `/monitoring` in the Angular app as `manager1@safedrive.local`, then run the driving simulator
  (below) with `--profile risky`. Events appear on the list and the map as they are sent.

## Background jobs (Hangfire, §6.2)

Hangfire runs inside the API and keeps its jobs in the `hangfire` schema of the same PostgreSQL database
(created automatically on first start). Nothing extra to install.

| Job | When | What it does |
|---|---|---|
| `recalculate-scores` | every night 02:00 | Recalculates every driver's 30-day score and risk level, then notifies each Safety Manager (in-app and email) about drivers who just became **High** |
| `weekly-scorecard` | Sunday 08:00 | Emails each active driver their score, risk level, trips, distance and events of the last 7 days |
| `mark-missed-sessions` | every night 02:30 | Coaching sessions still Scheduled 24 hours after their time become **Missed**; the driver is notified |
| driver score | right after a trip ends or a dispute is dismissed | Fire-and-forget recalculation of that driver's 30-day score; notifies the Safety Managers at once if the driver just became **High** |

Times use the `Jobs` section of `appsettings.json` (cron, time zone `Asia/Amman`).

**Job state (#81):** `GET /api/admin/jobs` (Admin and Safety Manager) lists each recurring job with its schedule,
last run, last result (`Succeeded`, `Failed`...) and next run. The app shell shows it on the "Nightly score job" card;
`SafeDrive.API/Jobs/HangfireRecurringJobMonitor.cs` reads it from Hangfire's storage for Core's `IRecurringJobMonitor`.

**Run a job now (demo):** as Admin, `POST /api/admin/jobs/recalculate-scores`, `/weekly-scorecard` or
`/mark-missed-sessions`. Each returns **202** with the job id.

**Dashboard:** log in as Admin, copy the token and open `https://localhost:7001/hangfire?access_token=<token>`.
The token is kept in an HttpOnly cookie for `/hangfire` only, so the dashboard pages keep working. Other roles get 403.

**Emails in development:** with `Smtp:Host` empty (the default) every email is saved as an `.eml` file in
`SafeDrive.API/App_Data/emails` (ignored by git); double-click to open it. To send real emails, set `Smtp:Host`,
`Smtp:Port`, `Smtp:Username` and `Smtp:Password` in User Secrets. The same `IEmailSender` serves notifications (FR-24).

The job logic is in `SafeDrive.Core/Jobs/ScheduledJobService.cs` (no Hangfire code in Core); the Hangfire setup is
in `SafeDrive.API/Extensions/HangfireExtensions.cs`.

## Dashboard, scorecard and export (FR-25 to FR-28)

| Endpoint | Who | What |
|---|---|---|
| `GET /api/dashboard/kpis` | Staff | Active drivers (trip in 30 days), fleet average score, high-risk drivers, events this week |
| `GET /api/dashboard/activity` | Staff | Trips in progress and open disputes, for the app shell (#81) |
| `GET /api/dashboard/fleet-score-weekly?weeks=8` | Staff | Fleet average score per week (line chart) |
| `GET /api/dashboard/events-by-type?days=30` | Staff | Events by type (bar chart), every type listed |
| `GET /api/scorecard/me` · `GET /api/scorecard/{driverId}` | Driver (own) · Staff | Score, risk level, 8 weeks of scores, events by type |
| `GET /api/reports/scorecard?from=&to=&driverId=&format=xlsx\|pdf` | Staff (any driver or all) · Driver (own) | Excel or PDF download |

- Weeks start on Sunday (UTC); dismissed events are never counted. `SafeDrive.Core/Common/WeekCalendar.cs` holds
  the week arithmetic.
- The weekly charts read `DriverScoreHistory` (FR-18): a week's value is the average of the daily scores saved in
  that week, and a week with no saved scores comes back as `null`.
- The export uses **ClosedXML** (`ExcelScorecardWriter`) and **QuestPDF** (`PdfScorecardWriter`, Community licence)
  in `SafeDrive.Infra/External/Reports`. Core only sees `IScorecardReportWriter`, so another format is one new class.
- The export score is the distance-weighted average of the completed trips in the chosen period (the FR-16 rule),
  so a report for November shows November's driving, not today's 30-day score.

## Notifications (FR-24)

| Endpoint | Who | What |
|---|---|---|
| `GET /api/notifications?unreadOnly=&page=&pageSize=` | Signed in | Own notifications, newest first |
| `GET /api/notifications/unread-count` | Signed in | `{ count }` for the bell badge |
| `POST /api/notifications/{id}/read` | Signed in | Marks one as read (**404** for another user's notification) |
| `POST /api/notifications/read-all` | Signed in | Marks all own notifications as read |

Disputes, coaching sessions and the background jobs create notifications through
`SafeDrive.Core/Services/NotificationService.cs` (`NotifyAsync` for one user, `NotifyRoleAsync` for every active
user in a role). Each call saves the in-app notification first, pushes it live to the user's open tabs (`notificationCreated` on
`/hubs/safety`, #81), then sends an email copy through `IEmailSender`; a push or email failure is logged and does not
undo the notification.

## Top-bar search (#81)

`GET /api/search?q=` (signed in, 2-100 characters) returns `{ drivers, trips, vehicles }` with at most 5 matches each:

| Group | Matches on | Who |
|---|---|---|
| Drivers | name, e-mail, licence number (active drivers first) | Admin, Safety Manager |
| Trips | trip number (`1312` or `#1312`, shown first), driver name, plate (newest first) | Staff: all · Driver: own trips only |
| Vehicles | plate number, model | Admin, Safety Manager |

A driver gets empty `drivers` and `vehicles` groups. The logic is in `SafeDrive.Core/Services/SearchService.cs` and
the queries in `SafeDrive.Infra/Repositories/SearchRepository.cs` (ILIKE "contains", like the list searches).

## Database and migrations (EF Core Code First)

- Entities: `SafeDrive.Core/Entities` · enums: `SafeDrive.Core/Enums`
- `AppDbContext` and one Fluent API configuration per entity: `SafeDrive.Infra/Data`
- Migrations: `SafeDrive.Infra/Data/Migrations`
- Reference data (roles, score rules): `SafeDrive.Infra/Data/Seed/SeedData.cs`
- The model mirrors the reference design in [`../database/01_schema.sql`](../database/01_schema.sql):
  same table and column names, keys, unique indexes, check constraints and the partial unique index
  that allows only one trip in progress per driver. The lockout columns `Users.FailedLoginCount` and
  `Users.LockedAt` (FR-02) are an addition to that design.

Enums are stored as text (`'InProgress'`, `'High'`, ...) so the data stays readable in pgAdmin.

**Changing the model** — after editing an entity or configuration, from the `backend` folder:

```bash
dotnet tool restore
dotnet ef migrations add <DescriptiveName> --project SafeDrive.Infra --startup-project SafeDrive.API --output-dir Data/Migrations
```

Then run the API: the new migration is applied on startup. Never edit or delete a migration that is
already on `main`; add a new one instead. Generated migration files do not count toward contribution
(brief §8.4), so keep model changes in the same pull request as the feature that needs them.
