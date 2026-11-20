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
├── frontend/       Angular app — open in VS Code
└── docs/           brief, plan, presentation, erd.png, screenshots/
```

Backend architecture and run steps: [`backend/README.md`](backend/README.md) ·
Database design: [`database/README.md`](database/README.md)

## Team

| Member | Area (proposed, to be confirmed) | Requirements |
|---|---|---|
| Ashraf Awwad (team leader) | Repo & project setup, JWT & roles, interceptor & guards, user management, profile & photo, Swagger, seed & README coordination | FR-01 → FR-06 |
| Anas Alnajar | Vehicles & score rules, paginated lists, dashboard & charts, Excel/PDF export | FR-07 → FR-09, FR-25 → FR-28 |
| Rasmi Mohammed Ghanem | Trips & events, scoring engine, DriverScoreHistory, Hangfire jobs + admin trigger | FR-10 → FR-13, FR-15 → FR-18, §6.2 |
| Ibrahim Kamal | Driving simulator, live monitoring with SignalR, Leaflet maps, trip details page | FR-11 (simulator), FR-14, FR-19, §6.1 |
| Aya Akram Al-Jayousi | Disputes & coaching workflows, notifications + counter, emails & weekly scorecard | FR-20 → FR-24 |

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
4. **Frontend:** _added with the Angular app (issue #1)._

## Demo logins

Created automatically on the first run of the API (development / demo only). Password for all accounts: **`SafeDrive@123`**

| Role | E-mail | Name |
|---|---|---|
| Admin | `admin@safedrive.local` | Fleet Administrator |
| Safety Manager | `manager1@safedrive.local` | Lina Haddad |
| Safety Manager | `manager2@safedrive.local` | Omar Khalil |
| Driver | `driver1@safedrive.local` | Yousef Saleh |
| Driver | `driver2@safedrive.local` | Hamza Nasser |

More drivers, vehicles, trips and events are added to the seed by each feature owner.
