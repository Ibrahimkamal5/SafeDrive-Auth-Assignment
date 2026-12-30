# SafeDrive API contract

The agreement between the backend and the Angular app: the rules every endpoint follows, the endpoints that
exist today, and the endpoints each owner will add. **Swagger (`/swagger`) is the source of truth for exact
schemas**; this file is the plan and the rules.

**Status:** ✅ implemented on `main` · 🟡 planned (shape agreed, may get extra fields)

**Changing the contract:** when you add or change an endpoint, update this file in the same pull request and
switch the row to ✅. A change to an existing ✅ endpoint needs the team leader's review, because the Angular
app may already use it.

---

## 1. Rules for every endpoint

### 1.1 Basics

| Topic | Rule |
|---|---|
| Base URL | `https://localhost:7001` in development; every route starts with `/api` |
| Format | JSON, property names in **camelCase** (`plateNumber`, `mustChangePassword`) |
| Enums | Sent and returned as their **names**: `"Driver"`, `"Speeding"`, `"High"`, `"InProgress"` (never numbers) |
| Dates | ISO 8601 in **UTC**, e.g. `2026-11-29T14:21:24Z`. The client converts to local time for display |
| Ids | `int`, in the route: `/api/trips/15` |
| Scores | Scores are numbers 0 - 100 with up to 2 decimals; `null` means "No data" |
| Routes | Plural nouns in kebab-case: `/api/score-rules`, `/api/coaching-sessions` |

### 1.2 Authentication and roles

- Every endpoint needs `Authorization: Bearer <token>` except the public registration, login and password-reset
  endpoints and the OpenAPI document
  (brief §2: there are no public pages).
  This is enforced by a fallback policy, so a new endpoint is protected even if you forget `[Authorize]`.
- Roles: `Admin`, `SafetyManager`, `Driver`. Use the constants in `Core/Common/RoleNames.cs`
  (`RoleNames.Staff` = Admin or SafetyManager), never string literals.
- Token claims: `sub` (user id), `email`, `name`, `role`, `must_change_password`. Read the id with
  `User.GetUserId()` in a controller; never take the caller's id from the body or the query.
- A user with a temporary password gets **403 "Password change required"** everywhere except `GET /api/auth/me`
  and `POST /api/auth/change-password` (mark other exceptions with `[AllowPendingPasswordChange]`).
- Tokens are re-checked on every request: if the account was deactivated or its role changed, the request gets
  **401** and the client must log in again.
- **"Own only" rows** of the permissions matrix (a driver's trips, events, sessions, scorecard) are filtered
  in the service by the caller's id. A driver asking for another driver's record gets **404**, not 403, so ids
  of other people's data are not revealed.

### 1.3 Status codes

| Code | When |
|---|---|
| 200 OK | Read or update succeeded; the body is the resource |
| 201 Created | `POST` created a resource; body = the resource, `Location` header = its URL |
| 202 Accepted | Work was queued (Hangfire trigger endpoints) |
| 204 No Content | Delete succeeded |
| 400 Bad Request | Validation failed, or a workflow rule refused the change (wrong status, missing note, date in the past) |
| 401 Unauthorized | No token, invalid or expired token, or wrong login |
| 403 Forbidden | Signed in but the role is not allowed, or the password must be changed first; on login, the account is deactivated or locked |
| 404 Not Found | The id does not exist, or it belongs to another user ("own only") |
| 409 Conflict | Unique value already used, or the action conflicts with the current state (second trip in progress, vehicle already on a trip, deleting a vehicle with trips) |

### 1.4 Errors

Every error body is an RFC 7807 **ProblemDetails** object, so Angular can show `detail` (or `title`) in one place:

```json
{ "type": "...", "title": "Conflict", "status": 409, "detail": "A user with this email already exists.", "traceId": "..." }
```

Validation errors (400 from data annotations) add an `errors` map, one array of messages per field:

```json
{ "title": "One or more validation errors occurred.", "status": 400,
  "errors": { "PageSize": ["PageSize must be between 1 and 100."] } }
```

In the service layer, throw the exceptions in `Core/Exceptions` (`BadRequestException`, `NotFoundException`,
`ConflictException`, `ForbiddenException`); `GlobalExceptionHandler` turns them into the right status with your
message. A unique-index violation that slips past the service checks also becomes **409**. Unexpected errors
become **500** with a generic message and are logged; internal details never reach the client.

### 1.5 Lists, paging, search and sorting

Every list that can grow takes these query parameters and returns `PagedResult<T>`:

| Query | Meaning |
|---|---|
| `page` | 1-based, default 1 |
| `pageSize` | 1 - 100, default 10 |
| `search` | Optional free text, case-insensitive |
| `sortBy` | One of the fields listed for that endpoint (anything else is **400**) |
| `sortDirection` | `asc` (default) or `desc` |
| filters | Endpoint-specific, e.g. `role`, `isActive`, `type`, `riskLevel`, `from`, `to` |

```json
{ "items": [ ... ], "page": 1, "pageSize": 10, "totalCount": 37, "totalPages": 4,
  "hasNextPage": true, "hasPreviousPage": false }
```

Backend: inherit the query class from `Core/Common/PagedQuery` and return `Core/Common/PagedResult<T>`. Break ties
by `Id` in the same direction as the sort so pages never overlap. Date-range filters `from` / `to` are inclusive
UTC dates.

### 1.6 Request and response classes

| Kind | Name | Example |
|---|---|---|
| Response | `XxxDto` | `UserDto`, `VehicleDto`, `TripDto` |
| Create / update body | `XxxRequest` (or `SaveXxxDto` for one body used by create and update) | `CreateUserRequest`, `SaveVehicleDto` |
| List query | `XxxQuery : PagedQuery` | `UserQuery`, `TripQuery` |
| Workflow action body | `<Action>Request` | `DisputeEventRequest`, `CompleteSessionRequest` |

DTOs live in `SafeDrive.Core/DTOs/<Area>/` with namespace `SafeDrive.Core.DTOs.<Area>`. Never return an entity
or a password hash. Validate with data annotations (`[Required]`, `[Range]`, `[AllowedValues]`); make value
types nullable with `[Required]` (`int? VehicleId`) so a missing value is a 400 and not a silent 0.

### 1.7 Workflows (brief §5)

The client never sets a status. Each transition is its own action endpoint (`POST /api/events/{id}/dismiss`),
and the service checks the transition table; a change that is not allowed returns **400** with a clear message.
Final states (Accepted, Dismissed, Completed, Missed) refuse every action.

### 1.8 Files

- Upload: `multipart/form-data` with one field named `file`; jpg, jpeg, png or webp up to 2 MB. The content is
  checked, not only the extension. Use `SafeDrive.API/Services/PhotoStorage.cs`.
- Photos are served as static files: `photoUrl` is a path such as `/uploads/users/<guid>.png`; prefix it with the
  API base URL in Angular.
- Downloads (Excel / PDF): the response is the file with `Content-Disposition: attachment` and the right content
  type (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` or `application/pdf`).

---

## 2. Implemented endpoints ✅

### Authentication (FR-01, FR-02) — Ashraf

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | Anyone | `{ fullName, email, phoneNumber, password, confirmPassword }` | 201 `UserSummaryDto` (Driver role) | 400, 409 duplicate e-mail |
| POST | `/api/auth/login` | Anyone | `{ email, password }` | 200 `{ token, expiresAt, user }` | 400, 401, 403 deactivated or locked |
| POST | `/api/auth/forgot-password` | Anyone | `{ email }` | 200 generic confirmation (does not reveal whether the e-mail exists) | 400 |
| POST | `/api/auth/reset-password` | Anyone | `{ token, password, confirmPassword }` | 204 | 400 invalid, expired or reused token / invalid password |
| GET | `/api/auth/me` | Signed in | | 200 `UserSummaryDto` | 401 |
| POST | `/api/auth/change-password` | Signed in | `{ currentPassword, newPassword }` | 200 new `{ token, expiresAt, user }` | 400, 401 |
| POST | `/api/auth/logout` | Anyone | | 204; removes the HttpOnly Hangfire dashboard cookie (login removes it too, #125) | |

`user` in the login response: `{ id, fullName, email, role, photoUrl, mustChangePassword }`. When
`mustChangePassword` is true, Angular sends the user to the change-password page first.

**Account lockout (FR-02).** Three consecutive wrong passwords lock the account: the third attempt and every
later attempt return **403** with a message the login page shows as it is, even when the password is correct.
Drivers and Safety Managers stay locked until an Admin calls `POST /api/users/{id}/unlock`. An Admin account
unlocks itself after 15 minutes, so the system is never left without an administrator. Active Admins get an
"Account locked" notification. A successful login resets the count. An unknown e-mail always returns the
generic 401, so the endpoint does not reveal which e-mails exist.

### Users (FR-01, FR-05, FR-06) — Ashraf

| Method | Route | Who | Body / query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/users` | Admin | `search, role, isActive, isLocked, sortBy (name, email, role, createdAt, score), sortDirection, page, pageSize` | 200 `PagedResult<UserDto>` | 400 |
| GET | `/api/users/{id}` | Admin | | 200 `UserDto` | 404 |
| POST | `/api/users` | Admin | `{ fullName, email, phoneNumber, role, temporaryPassword, licenceNumber?, joinedAt? }` | 201 `UserDto` | 400, 409 |
| PUT | `/api/users/{id}` | Admin | `{ fullName, phoneNumber, licenceNumber?, joinedAt? }` | 200 `UserDto` | 400, 404, 409 |
| PUT | `/api/users/{id}/role` | Admin | `{ role }` | 200 `UserDto` | 400 own role, 404, 409 last Admin |
| PUT | `/api/users/{id}/status` | Admin | `{ isActive }` | 200 `UserDto` | 400 self, 404, 409 last Admin |
| POST | `/api/users/{id}/unlock` | Admin | | 200 `UserDto` | 404 |

`UserDto`: `{ id, fullName, email, phoneNumber, role, photoUrl, licenceNumber, joinedAt, currentScore,
riskLevel, isActive, mustChangePassword, isLocked, lockedAt, createdAt }`. Driver-only fields are `null` for other
roles. `lockedAt` is `null` unless `isLocked` is true.

### Own profile (FR-05) — Ashraf

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/profile` | Signed in | | 200 `UserDto` | 401 |
| PUT | `/api/profile` | Signed in | `{ fullName, phoneNumber }` | 200 `UserDto` | 400 |
| POST | `/api/profile/photo` | Signed in | multipart `file` | 200 `UserDto` | 400 |
| DELETE | `/api/profile/photo` | Signed in | | 200 `UserDto` | |

### Vehicles (FR-07) — Ibrahim

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/vehicles` | Everyone signed in | paged list (FR-09, below) | 200 `PagedResult<VehicleDto>` | 400 |
| GET | `/api/vehicles/{id}` | Everyone signed in | | 200 `VehicleDto` | 404 |
| POST | `/api/vehicles` | Admin | `{ plateNumber, model, type, year }` | 201 `VehicleDto` | 400, 409 plate |
| PUT | `/api/vehicles/{id}` | Admin | same | 200 `VehicleDto` | 400, 404, 409 |
| DELETE | `/api/vehicles/{id}` | Admin | | 204 | 404, 409 has trips |
| POST | `/api/vehicles/{id}/photo` | Admin | multipart `file` | 200 `VehicleDto` | 400, 404 |

`VehicleDto`: `{ id, plateNumber, model, type (Van, Truck, Car), year, photoUrl }`.

### Score rules (FR-08) — Ashraf

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/score-rules` | Staff | | 200 `ScoreRuleDto[]` (5 rules) | |
| GET | `/api/score-rules/{id}` | Staff | | 200 `ScoreRuleDto` | 404 |
| PUT | `/api/score-rules/{id}` | Admin | `{ penaltyPoints (0-100), isActive }` | 200 `ScoreRuleDto` | 400, 404 |

`ScoreRuleDto`: `{ id, eventType, penaltyPoints, isActive, updatedAt }`. For score calculation use
`IScoreRuleService.GetPenaltyTableAsync()` (inactive rule = 0 points).

### Event list, review and disputes (FR-20, FR-21) — Aya

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/events` | Driver: own · Staff: all | `driverId, tripId, type, severity, reviewStatus, from, to, sortBy (occurredAt, severity), sortDirection, page, pageSize` | 200 `PagedResult<DrivingEventDto>` | 400 |
| POST | `/api/events/{id}/mark-reviewed` | Staff | | 200 `DrivingEventDto` (Reviewed) | 400 not New, 404 |
| POST | `/api/events/{id}/dispute` | Driver (own event, within 7 days) | `{ reason }` (5-1000) | 200 `DrivingEventDto` (Disputed) | 400 late / already disputed / final, 404 not yours |
| POST | `/api/events/{id}/accept` | Staff | | 200 `DrivingEventDto` (Accepted: the event stays in the score) | 400 not Disputed, 404 |
| POST | `/api/events/{id}/dismiss` | Staff | `{ note }` (5-1000, required) | 200 `DrivingEventDto` (Dismissed: removed from the score) | 400 no note / not Disputed, 404 |

`DrivingEventDto`: `{ id, tripId, driverId, type, severity, speedKmh, latitude, longitude, occurredAt, reviewStatus,
disputeReason, disputedAt, reviewNote, reviewedById, reviewedByName, reviewedAt }`.
Event list: a driver always gets only their own events (a `driverId` they send is ignored). `type`, `severity` and
`reviewStatus` take the enum names (section 4); `from` / `to` are ISO date-times. Default sort: `occurredAt asc`.
`sortBy=severity` orders Low, Medium, High (newest first within the same severity). The review queue is
`reviewStatus=Disputed`.
Side effects (brief §5.1): a dispute notifies every active safety manager; accept and dismiss notify the driver;
dismiss recalculates the trip score without the event, and a background job then recalculates the driver's
30-day score (§6.2).

### Driver score and risk level (FR-16, FR-17) — Ibrahim

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/driver-scores/{driverId}/recalculate` | Admin | | 200 `DriverScoreDto` | 404 not a driver |
| POST | `/api/driver-scores/recalculate-all` | Admin | | 200 `DriverScoreDto[]` (one per driver) | |

`DriverScoreDto`: `{ driverId, score, riskLevel, tripsCounted, becameHighRisk }`. `score` is the distance-weighted
average of the driver's completed trips that ended in the last 30 days, rounded to 2 decimals (a plain average when
every trip has distance 0), and `null` with `riskLevel` "No data" when there are none. Risk level: Low 80 and above,
Medium 60 up to 80, High below 60. The values are saved on the driver (`currentScore`, `riskLevel`).
The nightly job (§6.2) and the recalculation triggers (FR-18) call `IDriverScoreService` directly.

### Score history (FR-18) — Ashraf

| Method | Route | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/drivers/{driverId}/score-history` | Driver: own · Staff | `from, to` (yyyy-MM-dd, UTC; default the last 56 days, at most 366) | 200 `ScoreHistoryPointDto[]` oldest first | 400 bad range, 404 not a driver or another driver's id |

`ScoreHistoryPointDto`: `{ date, score }`. One `DriverScoreHistory` row per driver per UTC day, holding the last
score calculated that day. Every recalculation keeps the row of the day up to date, whatever triggered it: the
nightly job, a dismissed event (fire-and-forget job), a trip ending (`IDriverScoreService.RecalculateDriverAsync`,
called by the trip-end endpoint of FR-12) or an Admin. Days without a score ("No data") have no row and are not returned.

### Coaching sessions (FR-22, FR-23) — Aya

| Method | Route | Who | Body / query | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/coaching-sessions` | Staff | `{ driverId, scheduledAt, topic, eventIds: [] }` | 201 `CoachingSessionDto` | 400 past date / no events / events of another driver / dismissed event / not an active driver, 404 |
| GET | `/api/coaching-sessions` | Driver: own · Staff: all | `driverId, status, from, to, sortBy (scheduledAt), sortDirection, page, pageSize` | 200 `PagedResult<CoachingSessionDto>` | 400 |
| GET | `/api/coaching-sessions/{id}` | Driver: own · Staff | | 200 `CoachingSessionDto` with events | 404 (also another driver's session) |
| POST | `/api/coaching-sessions/{id}/reschedule` | Staff | `{ scheduledAt }` (future) | 200 `CoachingSessionDto` | 400 past date / not Scheduled, 404 |
| POST | `/api/coaching-sessions/{id}/complete` | Staff | `{ notes }` (3-2000, required) | 200 `CoachingSessionDto` (Completed) | 400 before the scheduled time / no notes / not Scheduled, 404 |
| POST | `/api/coaching-sessions/{id}/mark-missed` | Staff | | 200 `CoachingSessionDto` (Missed) | 400 before the scheduled time / not Scheduled, 404 |

`CoachingSessionDto`: `{ id, driverId, driverName, managerId, managerName, scheduledAt, topic, status, notes,
createdAt, events: DrivingEventDto[] }`. Lifecycle (brief §5.2): Scheduled → Completed or Missed, both final.
Scheduling and rescheduling notify the driver. Sessions still Scheduled 24 hours after their time are marked
Missed by the `mark-missed-sessions` job (§6.2).

### Start a trip (FR-10) — Anas

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/trips` | Driver | `{ vehicleId }` | 201 `TripDto` (InProgress), `Location: /api/trips/{id}` | 400, 404 vehicle, **409 a trip already in progress, or the vehicle is on another driver's trip** |
| GET | `/api/trips/current` | Driver | | 200 `TripDto` or 204 when none | |

`TripDto`: `{ id, driverId, driverName, vehicleId, plateNumber, startedAt, endedAt, distanceKm, score, status, eventCount }`.
The driver is always the caller (`User.GetUserId()`). The partial unique index `UX_Trips_OneInProgressPerDriver`
also returns **409** when two start requests arrive at the same moment. The `Location` header points to
`GET /api/trips/{id}` (FR-14). Eight demo vehicles (`SD-1001` … `SD-3002`) are seeded on startup.

### Vehicle and driver lists (FR-09) — Anas

| Method | Route | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/vehicles` | Everyone signed in | `search (plate, model), type (Van, Truck, Car), sortBy (plateNumber, model, year), sortDirection, page, pageSize` | 200 `PagedResult<VehicleDto>` | 400 |
| GET | `/api/drivers` | Staff | `search (name, email, licence), riskLevel (Low, Medium, High, NoData), sortBy (name, score), sortDirection, page, pageSize` | 200 `PagedResult<DriverDto>` | 400 |

`DriverDto`: `{ id, fullName, email, phoneNumber, photoUrl, licenceNumber, joinedAt, currentScore, riskLevel, isActive }`.
`riskLevel` is `Low`, `Medium`, `High` or `"No data"` (then `currentScore` is null); the filter value for those
drivers is `NoData`. Sorting by score lists "No data" drivers last in both directions. **Breaking change for the
Angular vehicles page:** `GET /api/vehicles` now returns `PagedResult<VehicleDto>`, not an array; read `items`.
The trip page reads `GET /api/vehicles?pageSize=100`.

### Driving events (FR-11) — Anas

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/trips/{id}/events` | Driver (own trip) | `{ type, severity, speedKmh, latitude, longitude, occurredAt }` | 201 `DrivingEventDto` (reviewStatus New) | 400 invalid value / trip not in progress / time outside the trip, 404 trip |

`occurredAt` is UTC and must lie within the trip: not before `startedAt`, at most one minute ahead of the server
clock (device clocks drift). Another driver's trip is **404**, not 403. No `Location` header: events are read with
the trip details (FR-14). Every saved event is pushed at once to the live monitoring hub (FR-19, below).

### End a trip and the trip score (FR-12, FR-15) — Anas

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| POST | `/api/trips/{id}/end` | Driver (own trip) | `{ distanceKm }` | 200 `TripDto` (Completed, with `endedAt`, `distanceKm`, `score`) | 400 invalid distance / trip not in progress, 404 trip |

`distanceKm` is required, 0 - 10000, kept with 2 decimals. Another driver's trip is **404**, not 403; ending a trip
that is already Completed is **400**. Trip score (FR-15) = max(0, 100 − Σ penalty points), where each event that is
not Dismissed costs its type's points from the current score rules (FR-08, inactive rule = 0) times its severity
(Low ×1, Medium ×2, High ×3); a trip with no events scores 100. The same `ScoringService` recalculates a completed
trip when one of its events is dismissed (FR-21). After the save the driver's 30-day score is recalculated in a
fire-and-forget background job (FR-18), so `GET /api/scorecard/{driverId}` (or `/api/scorecard/me`) may show the new
value a moment later. When that recalculation moves the driver to High risk, the Safety Managers are notified at once
(FR-24), the same way as by the nightly job.

### Trip list and trip details (FR-13, FR-14) — Anas

| Method | Route | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/trips` | Driver: own · Staff: all | `driverId, vehicleId, from, to, minScore, maxScore, status (InProgress, Completed), sortBy (startedAt, score, distanceKm), sortDirection, page, pageSize` | 200 `PagedResult<TripDto>` | 400 |
| GET | `/api/trips/{id}` | Driver: own · Staff | | 200 `TripDetailsDto` | 404 |

`from` / `to` are UTC days (`yyyy-MM-dd`) on `startedAt`, both included; `from` after `to` is **400**.
`minScore` / `maxScore` are 0 - 100 and both included; `minScore` above `maxScore` is **400**; a score filter only
finds Completed trips. Default sort: `startedAt desc` (newest first); `sortDirection` defaults to `desc`. Sorting by
`score` or `distanceKm` lists trips in progress last in both directions. A driver's list always holds only their own
trips (a `driverId` of someone else gives an empty page). `TripDetailsDto`: every `TripDto` field + `events:
DrivingEventDto[]`, oldest first, dismissed events included with their `reviewStatus`. Another driver's trip is
**404**, not 403.

### Background jobs (§6.2) — Ashraf

| Method | Route | Who | Body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/admin/jobs` | Staff | | 200 `RecurringJobStatusDto[]` (nightly score job first) | |
| POST | `/api/admin/jobs/recalculate-scores` | Admin | | 202 `JobQueuedDto` | |
| POST | `/api/admin/jobs/weekly-scorecard` | Admin | | 202 `JobQueuedDto` | |
| POST | `/api/admin/jobs/mark-missed-sessions` | Admin | | 202 `JobQueuedDto` | |
| GET | `/hangfire` | Admin (dashboard) | open `/hangfire?access_token=<token>` once | Hangfire UI | 401, 403 |

`JobQueuedDto`: `{ jobId, job, dashboardUrl }`. Each POST runs a recurring job now instead of waiting for its
schedule (the "Run now" buttons on the Admin page).
`RecurringJobStatusDto` (#81): `{ id, name, cron, timeZone, lastRunAt, lastResult, nextRunAt }`; `lastRunAt` and
`lastResult` (`Succeeded`, `Failed`, `Processing`, `Enqueued`...) are null until the job has run once. It feeds the
"Nightly score job" card of the app shell. Hangfire stores its data in the `hangfire` schema of the same
PostgreSQL database.

| Recurring job | Schedule (`Jobs` settings, Asia/Amman) | What it does |
|---|---|---|
| `recalculate-scores` | every night 02:00 | Recalculates every driver (FR-16, FR-17), then notifies each Safety Manager (in-app + email) about drivers who just became High |
| `weekly-scorecard` | Sunday 08:00 | Emails each active driver their score, risk level, trips, distance and events of the last 7 days (dismissed events excluded) |
| `mark-missed-sessions` | every night 02:30 | Coaching sessions still Scheduled 24 hours after their time → Missed, and the driver is notified (FR-23) |
| driver score (fire-and-forget) | when a trip ends or an event is dismissed | Recalculates that driver's 30-day score in the background (FR-18, FR-21) and notifies the Safety Managers if the driver just became High |

### Dashboard, scorecard and export (FR-25 to FR-28) — Rasmi

| Method | Route | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/dashboard/kpis` | Staff | | 200 `DashboardKpiDto` | |
| GET | `/api/dashboard/activity` | Staff | | 200 `{ tripsInProgress, openDisputes }` (#81, app shell) | |
| GET | `/api/dashboard/fleet-score-weekly` | Staff | `weeks` (1-52, default 8) | 200 `[{ weekStart, averageScore }]` oldest first | 400 |
| GET | `/api/dashboard/events-by-type` | Staff | `days` (1-365, default 30) | 200 `[{ type, count }]` every type | 400 |
| GET | `/api/scorecard/me` | Driver | | 200 `DriverScorecardDto` | |
| GET | `/api/scorecard/{driverId}` | Staff | | 200 `DriverScorecardDto` | 404 |
| GET | `/api/reports/scorecard` | Staff: any driver or all · Driver: own | `from, to` (dates, default last 30 days), `driverId?`, `format` (`xlsx`, `pdf`) | 200 file download | 400, 403 another driver, 404 |

- `DashboardKpiDto`: `{ activeDrivers, fleetAverageScore, highRiskDrivers, eventsThisWeek }`. Active drivers are
  active driver accounts with a trip in the last 30 days; `fleetAverageScore` is their average 30-day score (null
  when none has a score); `highRiskDrivers` counts active drivers whose risk level is High.
- `DashboardActivityDto` (#81): `tripsInProgress` counts trips not ended yet, `openDisputes` counts events with review
  status Disputed. The app shell shows them in the top bar ("3 trips in progress") and next to Events & disputes.
- `DriverScorecardDto`: `{ driverId, fullName, currentScore, riskLevel, weekly: [{ weekStart, score }], eventsByType: [{ type, count }] }`
  with 8 weeks and the events of the last 30 days. `riskLevel` is `"No data"` when there is no score.
- Weekly values average the daily rows of `DriverScoreHistory` (written by FR-18, #22); a week without rows is `null`.
- The export lists, for each driver in the period (both dates included): completed trips, distance, the
  distance-weighted score of those trips (the FR-16 rule over the chosen period) with its risk level, events by
  type and coaching sessions. Excel is built with ClosedXML, PDF with QuestPDF. A period can cover up to 366 days.
- Weeks start on **Sunday** (UTC). Dismissed events are never counted.

### Notifications (FR-24) — Aya

| Method | Route | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/notifications` | Signed in (own) | `unreadOnly, page, pageSize` (newest first) | 200 `PagedResult<NotificationDto>` | 400 |
| GET | `/api/notifications/unread-count` | Signed in (own) | | 200 `{ count }` | |
| POST | `/api/notifications/{id}/read` | Signed in (own) | | 204 (already read is fine) | 404 unknown or another user's |
| POST | `/api/notifications/read-all` | Signed in (own) | | 204 | |

`NotificationDto`: `{ id, title, message, link, isRead, createdAt }`. Every feature creates notifications through
one service, `INotificationService.NotifyAsync(userId, title, message, link)` and `NotifyRoleAsync(role, ...)`.
The in-app notification is saved first and an email copy is then sent; a failed email is logged and never undoes
the saved notification.

| Event | Who is notified | Link |
|---|---|---|
| Driving event with severity High saved | every active Safety Manager | `/events/{id}` |
| Dispute submitted | every active Safety Manager | `/events/{id}` |
| Dispute decided (accepted or dismissed) | the driver | `/events/{id}` |
| Coaching session scheduled or rescheduled | the driver | `/coaching-sessions` |
| Coaching session marked Missed by the nightly job | the driver | `/coaching-sessions/{id}` |
| Driver became High risk (nightly job, or the recalculation after a trip ends or an event is dismissed) | every active Safety Manager | `/drivers/{id}` |

### Live monitoring (FR-19) — Ashraf

| Item | Value |
|---|---|
| Hub URL | `/hubs/safety` (SignalR; WebSockets, falling back to Server-Sent Events or long polling) |
| Auth | Same JWT; the browser sends it as `?access_token=<token>` (SignalR cannot set headers on WebSockets). Accepted in the query string on this path only |
| Who | Every signed-in user (no token **401** on `/hubs/safety/negotiate`; a temporary password closes the connection) |
| Groups | Every connection joins `user-{id}`; Admins and Safety Managers also join `safety-managers` |
| Server → client | `eventReceived` with `LiveEventDto` to `safety-managers`, sent the moment `POST /api/trips/{id}/events` saves an event |
| Server → client | `notificationCreated` with `NotificationDto` to `user-{id}`, sent the moment a notification for that user is saved (#81) |
| Server → client | `tripChanged` with `{ tripId, status }` to `safety-managers` when a trip starts (`InProgress`) or ends (`Completed`); the app shell reloads its trips-in-progress count (#130) |
| Client → server | none (the screen only listens) |

`LiveEventDto`: `{ id, tripId, driverId, driverName, plateNumber, type, severity, speedKmh, latitude, longitude,
occurredAt, isHighSeverity }`. `isHighSeverity` is true for severity High; the screen highlights those events.
The client adds each event to the top of the list and to the map and shows a "Live / Reconnecting" badge
(automatic reconnect). A push that fails is logged and never fails the driver's request: the event is saved first.
A High event also notifies every active Safety Manager (FR-24, #64): in-app notification "High-severity event"
with the driver, plate, type, speed and trip, linking to `/events/{id}`, plus an email copy.
Drivers never join `safety-managers`, so they receive only their own `notificationCreated` messages (#81); the bell
adds one to its count and shows the new notification without polling `/api/notifications/unread-count`.

### Top-bar search (#81) — Ashraf

| Method | Route | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/search` | Staff: drivers, trips, vehicles · Driver: own trips | `q` (2-100 characters) | 200 `SearchResultDto` | 400 |

`SearchResultDto`: `{ drivers: [{ id, fullName, email, licenceNumber, riskLevel }], trips: [{ id, driverName,
plateNumber, startedAt, status, score }], vehicles: [{ id, plateNumber, model, type }] }`, at most 5 per group.
Drivers match on name, e-mail or licence (active first); trips on trip number (`1312` or `#1312`, listed first),
driver name or plate (newest first); vehicles on plate or model. A driver gets empty `drivers` and `vehicles`.

### Audit log (brief §10.1, extra) — Ashraf

| Method | Route | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/audit-logs` | Admin | `userId`, `systemOnly`, `action`, `from`, `to`, `page`, `pageSize` | 200 `PagedResult<AuditLogDto>` | 400 |
| GET | `/api/audit-logs/actors` | Admin | | 200 `[{ id, fullName, role }]` | |
| GET | `/api/audit-logs/actions` | Admin | | 200 `string[]` | |

`AuditLogDto`: `{ id, userId, userName, userRole, action, entityName, entityId, details, timestamp }`, newest first.
`userId` / `userName` are null for changes made by a background job (`systemOnly=true` lists only those). `from` is
inclusive and `to` exclusive (UTC); `from` must be before `to`. `details` is JSON text with what changed, where a
changed value is `{ from, to }`. Actions: `RoleChanged`, `UserDeactivated`, `UserReactivated`, `ScoreRuleChanged`,
`DisputeAccepted`, `DisputeDismissed`, `CoachingScheduled`, `CoachingRescheduled`, `CoachingCompleted`,
`CoachingMissed`. Each row is saved in the same transaction as the change it describes.

### Leaderboard and badges (brief §10.1, extra) — Ashraf

| Method | Route | Who | Query | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/leaderboard` | Everyone | `top` (1-100, staff only, default 100) | 200 `LeaderboardDto` | 400 |
| GET | `/api/badges` | Everyone | | 200 `BadgeDto[]` | |
| GET | `/api/badges/me` | Driver | | 200 `EarnedBadgeDto[]` | |
| GET | `/api/badges/drivers/{driverId}` | Staff | | 200 `EarnedBadgeDto[]` | 404 |

`LeaderboardDto`: `{ entries: LeaderboardEntryDto[], me, rankedDrivers, generatedAt }`, where `LeaderboardEntryDto` is
`{ rank, driverId, fullName, photoUrl, score, riskLevel, isMe, badges: [{ badgeId, name, icon, count }] }`. Active
drivers with a 30-day score are ranked highest first; equal scores share a rank (1, 2, 2, 4). A driver gets the top
10 plus their own entry in `me` (null while they have no score) and sees no other driver's `riskLevel`.
`BadgeDto`: `{ id, name, description, icon }`; `EarnedBadgeDto`: `{ badgeId, name, description, icon, earnedAt }`,
newest first.

Badges are awarded by the nightly "Recalculate driver scores" job after the scores are saved, and the driver gets a
notification linking to `/leaderboard`:

| Badge | Rule | At most |
|---|---|---|
| Smooth Driver | At least 3 completed trips in the last 7 days and no harsh braking in them (dismissed events do not count) | once a week |
| Clean Month | A saved score of 90 or more on each of the last 30 days | once every 30 days |
| Most Improved | The biggest rise of the previous calendar month (last score of the month minus the first); ties go to the higher final score | once a month, on the first nightly run of the month |

---

## 3. Planned endpoints 🟡

### 3.1 Lists for vehicles and drivers (FR-09) — Anas

Implemented: see section 2, "Vehicle and driver lists (FR-09)".

### 3.2 Trips and driving events (FR-10 to FR-15) — Anas

Implemented: see section 2 (start a trip, driving events, end a trip and the trip score, trip list and details).

### 3.3 Driver score and risk level (FR-16, FR-17) — Ibrahim

Implemented (section 2). Other features call the service directly:

```csharp
public interface IDriverScoreService
{
    Task<DriverScoreDto> RecalculateDriverAsync(int driverId, CancellationToken ct = default);   // 30-day weighted score + risk level
    Task<IReadOnlyList<DriverScoreDto>> RecalculateAllDriversAsync(CancellationToken ct = default); // nightly job
}
```

### 3.5 Event list (FR-21) — Aya

Implemented: see section 2, "Event list, review and disputes (FR-20, FR-21)".

---

## 4. Enum values

| Enum | Values |
|---|---|
| Role | `Admin`, `SafetyManager`, `Driver` |
| VehicleType | `Van`, `Truck`, `Car` |
| TripStatus | `InProgress`, `Completed` |
| DrivingEventType | `Speeding`, `HarshBraking`, `HarshAcceleration`, `SharpTurn`, `PhoneUse` |
| Severity | `Low`, `Medium`, `High` (penalty × 1, × 2, × 3) |
| ReviewStatus | `New`, `Reviewed`, `Disputed`, `Accepted`, `Dismissed` |
| CoachingSessionStatus | `Scheduled`, `Completed`, `Missed` |
| RiskLevel | `Low` (80+), `Medium` (60-79), `High` (below 60); `null` = "No data" |
