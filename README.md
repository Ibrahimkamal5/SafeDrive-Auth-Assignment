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
├── backend/    # ASP.NET Core API + driving simulator
├── frontend/   # Angular app
└── docs/       # brief, architecture, plan, presentation, erd.png, screenshots/
```

## Team

| Member | Area (proposed, to be confirmed) | Requirements |
|---|---|---|
| Ashraf Awwad (team leader) | Repo & project setup, JWT & roles, interceptor & guards, user management, profile & photo, Swagger, seed & README coordination | FR-01 → FR-06 |
| Anas Alnajjar | Vehicles & score rules, paginated lists, dashboard & charts, Excel/PDF export | FR-07 → FR-09, FR-25 → FR-28 |
| Rasmi Ghanem | Trips & events, scoring engine, DriverScoreHistory, Hangfire jobs + admin trigger | FR-10 → FR-13, FR-15 → FR-18, §6.2 |
| Ibrahim Kamal | Driving simulator, live monitoring with SignalR, Leaflet maps, trip details page | FR-11 (simulator), FR-14, FR-19, §6.1 |
| Aya Jayyousi | Disputes & coaching workflows, notifications + counter, emails & weekly scorecard | FR-20 → FR-24 |

## How we work on GitHub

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

_To be completed as the project is built: database, secrets (`appsettings.Example.json`), backend, frontend._

## Demo logins

_To be added with the seed data._
