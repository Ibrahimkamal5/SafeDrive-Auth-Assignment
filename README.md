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
| Libraries | SignalR, Hangfire (PostgreSql), Leaflet + OpenStreetMap, QuestPDF, ClosedXML, ng2-charts, MailKit |
| API docs | Swagger / OpenAPI with JWT Authorize |

## Repository structure

```
safedrive-04/
├── backend/        ASP.NET Core Web API — open backend/SafeDrive04.slnx in Visual Studio
│   ├── SafeDrive.Core/     entities, DTOs, interfaces, services (business rules)
│   ├── SafeDrive.Infra/    EF Core DbContext, repositories, email, storage, security, reports
│   └── SafeDrive.API/      controllers, SignalR hub, middleware, DI wiring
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
| Ashraf Awwad (team leader) | `AshrafAwwad96` | Project setup & API contract, authentication & roles, user management, profile & photo, score rules, Hangfire jobs, Angular core (interceptor, guards), documentation | FR-01 → FR-06, FR-08, §6.2 (#1 – #9, #11, #23, #34) |
| Anas Alnajjar | `anas-alnajjar98` | Trips & driving events, driving simulator, paginated lists, trip list & details with map, trip score | FR-09 → FR-15 (#12 – #19) |
| Ibrahim Kamal | `Ibrahimkamal5` | Vehicles, driver 30-day score, risk levels | FR-07, FR-16, FR-17 (#10, #20, #21) |
| Rasmi Ghanem | `arim0l0lm-create` | Dashboard KPI cards & charts, driver scorecard, Excel / PDF export | FR-25 → FR-28 (#30 – #33) |
| Aya Al-Jayousi | `ayajayousi02` | Disputes & coaching workflows, notifications + unread counter, emails & weekly scorecard | FR-20 → FR-24 (#25 – #29) |

**Shared work (Ashraf + Anas):** score recalculation triggers & `DriverScoreHistory` (FR-18, #22) and live
monitoring with SignalR (FR-19, #24).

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

## Demo logins

Created automatically when the API starts (development / demo only). The accounts use the team members'
names; the e-mail shows the role. Password for all accounts: **`SafeDrive@123`**

| Role | E-mail | Name |
|---|---|---|
| Admin | `admin@safedrive.local` | Ashraf Awwad |
| Safety Manager | `manager1@safedrive.local` | Anas Alnajjar |
| Safety Manager | `manager2@safedrive.local` | Rasmi Ghanem |
| Driver | `driver1@safedrive.local` | Ibrahim Kamal |
| Driver | `driver2@safedrive.local` | Aya Al-Jayousi |

More drivers, vehicles, trips and events are added to the seed by each feature owner.
