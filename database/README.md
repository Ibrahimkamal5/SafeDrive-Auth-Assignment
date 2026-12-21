# Database — SafeDrive (PostgreSQL)

Reference design for the SafeDrive database (brief section 4). The real database is created by
**EF Core Code First migrations** in `backend/SafeDrive.Infra` (issue #2); these files are the
agreed design that the entities, Fluent API configurations and migrations must match.

| File | What it is |
| --- | --- |
| `01_schema.sql` | The 10 core tables, keys, constraints, indexes and reference data (roles, score rules) |
| `02_optional_extras.sql` | Extra-credit tables (brief §10.1): `AuditLogs`, `Badges`, `DriverBadges` — only after the core works |
| `SafeDrive_ERD.png` | Entity relationship diagram of the design |
| `SafeDrive-04 - Database Tables.pdf` | Why each table exists, with a scenario for each |

## Tables

| # | Table | Purpose | Used by |
| --- | --- | --- | --- |
| 1 | `Roles` | Admin, SafetyManager, Driver | FR-01, FR-06 |
| 2 | `Users` | All accounts; drivers also have licence, join date, current score and risk level | FR-01 → FR-06, FR-16, FR-17 |
| 3 | `Vehicles` | Plate (unique), model, type, year, photo | FR-07, FR-09 |
| 4 | `ScoreRules` | Penalty points per event type (one row per type) | FR-08, FR-15 |
| 5 | `Trips` | Start, end, distance, score, status; one `InProgress` trip per driver | FR-10 → FR-13 |
| 6 | `DrivingEvents` | Type, severity, speed, position, time + review / dispute data | FR-11, FR-19 → FR-21 |
| 7 | `CoachingSessions` | Driver, manager, time, topic, status, notes | FR-22, FR-23 |
| 8 | `CoachingSessionEvents` | Many-to-many between sessions and events | FR-22 |
| 9 | `Notifications` | In-app notifications with read flag | FR-24 |
| 10 | `DriverScoreHistory` | One score per driver per day, for the trend charts | FR-18, FR-26, FR-27 |
| 11 | `AuditLogs` | Who changed what, and when (extra feature; `UserId` null = background job) | Brief §10.1 |
| 12 | `Badges` | Smooth Driver, Clean Month, Most Improved (seed data) | Brief §10.1 |
| 13 | `DriverBadges` | Each badge a driver earned and when; the same badge can be earned again later | Brief §10.1 |

## Conventions

- PascalCase quoted names — the same names EF Core (Npgsql) generates by default.
- Every timestamp is `TIMESTAMPTZ` and stored in **UTC**.
- Rules that one row can guarantee are enforced in the database (`CHECK`, `UNIQUE`, `FK`, partial index).
  Rules that need the current time or another table (7-day dispute window, "driver of the trip only",
  "session in the future", "link at least one event") are enforced in the **service layer**.
- Hangfire creates its own tables (schema `hangfire`) on first run — do not create them by hand.

## Try the script on its own (optional)

```bash
createdb safedrive_design
psql -d safedrive_design -f database/01_schema.sql
```

Use a separate database for this test so it does not clash with the one the migrations create.
