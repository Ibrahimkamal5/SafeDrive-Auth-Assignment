# SafeDrive — Driver Behavior & Safety System

**Final Project: Driver Behavior (SafeDrive) – Team SafeDrive-04** · Dalil Academy

SafeDrive gives fleet companies a fair, evidence-based way to measure how each driver drives.
Every trip gets a score out of 100, every driver gets a 30-day score and a risk level, safety managers
watch driving events live, drivers can dispute wrong events, and high-risk drivers get coaching.

## Tech stack

| Layer | Use |
|---|---|
| Backend | ASP.NET Core Web API, EF Core + Npgsql, JWT |
| Frontend | Angular, Reactive Forms, interceptors, route guards |
| Database | PostgreSQL |
| Libraries | SignalR, Hangfire (PostgreSql), Leaflet + OpenStreetMap, QuestPDF, ClosedXML, ng2-charts, SMTP email (System.Net.Mail) |
| API docs | Swagger / OpenAPI with JWT Authorize |

## Repository structure

```
safedrive-04/
├── backend/        ASP.NET Core Web API — open backend/SafeDrive04.slnx in Visual Studio
│   ├── SafeDrive.Core/     entities, DTOs, interfaces, services (business rules)
│   ├── SafeDrive.Infra/    EF Core DbContext, repositories, email, storage, security, reports
│   ├── SafeDrive.API/      controllers, SignalR hub, middleware, DI wiring
│   ├── SafeDrive.Simulator/ console app that drives a trip through the API
│   └── SafeDrive.Tests/    xUnit unit tests for the business rules
├── database/       PostgreSQL reference design: schema scripts, ERD, table descriptions
├── frontend/       Angular 22 app — open in VS Code, run with npm start
└── docs/           brief, plan, presentation, erd.png, screenshots/
```

Backend architecture and run steps: [`backend/README.md`](backend/README.md) ·
API contract (endpoints, DTOs, error and paging rules): [`docs/API-CONTRACT.md`](docs/API-CONTRACT.md) ·
Database design: [`database/README.md`](database/README.md)

## Team

Every issue is assigned to its owner on GitHub and tracked on the **SafeDrive-04 Board**.

| Member | GitHub | Area | Requirements (issues) |
|---|---|---|---|
| Ashraf Awwad (team leader) | `AshrafAwwad96` | Project setup & API contract, authentication & roles, user management, profile & photo, score rules, Hangfire jobs, score history & recalculation triggers, live monitoring with SignalR, high-severity notifications, Angular core (interceptor, guards), documentation, extra features: audit log, leaderboard and badges | FR-01 → FR-06, FR-08, FR-18, FR-19, §6.2, §10.1 (#1 – #9, #11, #22 – #24, #34, #64, #113, #114) |
| Anas Alnajjar | `anas-alnajjar98` | Trips & driving events, driving simulator, paginated lists, trip list & details with map, trip score | FR-09 → FR-15 (#12 – #19) |
| Ibrahim Kamal | `Ibrahimkamal5` | Vehicles, driver 30-day score, risk levels | FR-07, FR-16, FR-17 (#10, #20, #21) |
| Rasmi Ghanem | `arim0l0lm-create` | Dashboard KPI cards & charts, driver scorecard, Excel / PDF export | FR-25 → FR-28 (#30 – #33) |
| Aya Al-Jayousi | `ayajayousi02` | Disputes & coaching workflows, notifications + unread counter, emails & weekly scorecard | FR-20 → FR-24 (#25 – #29) |

**Critical path:** trips and events (#13, #14) → trip score (#19) → driver score and risk level (#20, #21)
→ recalculation and history (#22) → dashboard, scorecard and export (#30 – #33). Notifications (#29) are
used by disputes, coaching and the Hangfire jobs, so they are built early.

## How we work on GitHub

Full terminal commands (clone, branch, commit, push, pull request, review): **[CONTRIBUTING.md](CONTRIBUTING.md)**


1. **Every task is an issue** whose title starts with the requirement ID, e.g. `FR-18 Calculate the trip score`.
   Assign it to yourself and add a label (`backend`, `frontend`, `bug`).
2. **Every issue gets its own branch** from the latest `main`:
   `feature/18-trip-score`, `fix/47-dismissed-event-score`.
3. **Commit small and often** with clear messages: `feat: add trip score calculation service (#18)`.
4. **Open a pull request** with `Closes #18`, explain what changed, add a screenshot for UI changes.
5. **Another member reviews**, runs the code, comments, then approves. Never merge your own PR without review.
6. After merging, delete the branch and move the card to **Done** on the project board.

Rules: never push directly to `main`, never force-push, never commit secrets, and commit your own work
from your own account. Before your first commit set:

```bash
git config --global user.name "Your Full Name"
git config --global user.email "the-email-on-your-github-account@example.com"
```

## Setup

1. **Database:** install PostgreSQL and pgAdmin. The database is created by EF Core migrations (issue #2).
2. **Secrets:** copy the settings from `backend/SafeDrive.API/appsettings.Example.json` into
   *Manage User Secrets* of `SafeDrive.API` with your own values. Never commit real secrets.
3. **Backend:** open `backend/SafeDrive04.slnx`, set `SafeDrive.API` as startup project, run the `https` profile.
4. **Frontend:** install Node.js 22.22+ or 24.15+, then `cd frontend`, `npm install`, `npm start` and open
   `http://localhost:4200` (the API must be running). Details: [`frontend/README.md`](frontend/README.md).

### Environment variables

Use .NET User Secrets or deployment environment variables for configuration. Required names are
`ConnectionStrings__DefaultConnection` and `Jwt__Key`. Optional mail and reset-link settings are
`Smtp__Host`, `Smtp__Port`, `Smtp__EnableSsl`, `Smtp__From`, `Smtp__Username`, `Smtp__Password`,
`Smtp__PickupDirectory`, and `PasswordReset__FrontendBaseUrl`. Do not put real values in this repository.

## Demo logins

Created automatically when the API starts (development / demo only). The accounts use the team members'
names; the e-mail shows the role. Password for all accounts: **`SafeDrive@123`**

| Role | E-mail | Name |
|---|---|---|
| Admin | `admin@safedrive.local` | Ashraf Awwad |
| Safety Manager | `manager1@safedrive.local` | Anas Alnajjar |
| Safety Manager | `manager2@safedrive.local` | Rasmi Ghanem |
| Driver | `driver1@safedrive.local` | Ibrahim Kamal (careful driving) |
| Driver | `driver2@safedrive.local` | Aya Al-Jayousi (average driving) |
| Driver | `driver3@safedrive.local` | Omar Khalil (risky driving) |
| Driver | `driver4@safedrive.local` | Hala Saleh (careful driving) |
| Driver | `driver5@safedrive.local` | Mahmoud Tarawneh (risky driving) |
| Driver | `driver6@safedrive.local` | Lina Haddad (careful driving) |
| Driver | `driver7@safedrive.local` | Yazan Ali (average driving) |
| Driver | `driver8@safedrive.local` | Khaled Odeh (average driving) |
| Driver | `driver9@safedrive.local` | Sara Nasser (careful driving) |
| Driver | `driver10@safedrive.local` | Fadi Qasem (risky driving) |

The first start also adds eight vehicles and eight weeks of history for the ten drivers (brief §4): about 180
completed trips with driving events, events already reviewed, disputes in every state (open, accepted, dismissed),
coaching sessions (completed, missed, upcoming) and a daily score history, so the dashboard, the scorecards and the
charts have data at once. The history is generated with a fixed random seed, so every database looks the same; it
is added only once and never touches trips created later.


## Database design (ERD)

Generated with the pgAdmin ERD Tool from the `public` schema of the running database (EF Core migrations),
so it shows exactly the tables the API uses. Hangfire keeps its own tables in the separate `hangfire` schema.
Table descriptions and the reference SQL scripts: [`database/README.md`](database/README.md).

![SafeDrive ERD](docs/erd.png)

## Screenshots

| | |
|---|---|
| ![Home page](docs/screenshots/01-home.png) **Home page:** what SafeDrive does and the API status | ![Sign in](docs/screenshots/02-login.png) **Sign in:** one form for every role (FR-03) |
| ![Live monitoring](docs/screenshots/03-live-monitoring.png) **Live monitoring:** events arrive over SignalR, high severity highlighted (FR-19) | ![Live monitoring, dark mode](docs/screenshots/04-live-monitoring-dark.png) **Dark mode:** the same page with the dark theme |
| ![Search](docs/screenshots/05-search.png) **Top-bar search:** drivers, trips and vehicles in one box | ![UI kit](docs/screenshots/06-ui-kit.png) **UI kit:** the shared components every page is built from |
| ![Swagger UI](docs/screenshots/07-swagger.png) **Swagger UI:** every endpoint, with the JWT Authorize button | ![Hangfire](docs/screenshots/08-hangfire.png) **Hangfire:** the recurring jobs (Admin only) |
| ![Drivers](docs/screenshots/09-drivers.png) **Drivers:** search, risk filter, sorting and paging, riskiest first (FR-09) | ![Users](docs/screenshots/10-users.png) **Users:** create accounts, change roles, deactivate and unlock (FR-01, FR-06) |
| ![My profile](docs/screenshots/11-profile.png) **My profile:** name, phone and photo for every role; drivers also see their licence (FR-05) | ![Background jobs](docs/screenshots/12-jobs.png) **Background jobs:** run a job now and open the Hangfire dashboard (Admin) |
| ![Vehicles](docs/screenshots/13-vehicles.png) **Vehicles:** search, type filter, sorting, add, edit, delete and photo (FR-07) | ![Events and disputes](docs/screenshots/14-events.png) **Events & disputes:** drivers dispute within 7 days; staff keep or remove the event (FR-20, FR-21) |
| ![Score rules](docs/screenshots/15-score-rules.png) **Score rules:** penalty points per event type and their cost by severity; Admins edit them (FR-08) | ![Coaching sessions](docs/screenshots/16-coaching.png) **Coaching sessions:** schedule, reschedule, complete or mark missed; drivers see their sessions and notes (FR-22, FR-23) |
| ![Notifications](docs/screenshots/17-notifications.png) **Notifications:** a driver's notifications with read / unread and the bell counter (FR-24) | ![Notifications, dark mode](docs/screenshots/18-notifications.png) **Notifications, dark mode:** the same list with the dark theme |
| ![Dashboard](docs/screenshots/19-dashboard.png) **Dashboard:** KPI cards, fleet score per week and events by type with ng2-charts (FR-25, FR-26) | ![Driver scorecard](docs/screenshots/20-scorecard.png) **Driver scorecard:** score gauge, risk level, badges, weekly score and events by type, with Excel / PDF export (FR-27, FR-28) |
| ![Trips](docs/screenshots/21-trips.png) **Trips:** filters by driver, vehicle, score and dates, sorting and paging (FR-13) | ![Trip details](docs/screenshots/22-trip-details.png) **Trip details:** the route and each event on the map, with the trip score (FR-14, FR-15) |
| ![My trip](docs/screenshots/23-my-trip.png) **My trip:** a driver starts a trip with a vehicle and ends it with the distance (FR-10, FR-12) | ![Audit log](docs/screenshots/24-audit-log.png) **Audit log (extra):** who changed what and when, with old → new values and filters (brief §10.1) |
| ![Leaderboard](docs/screenshots/25-leaderboard.png) **Leaderboard (extra):** podium and ranking by 30-day score, with badges (brief §10.1) | ![Leaderboard, driver](docs/screenshots/26-leaderboard-driver.png) **Leaderboard for a driver:** their own rank, score and badges; other drivers' risk levels stay hidden |
