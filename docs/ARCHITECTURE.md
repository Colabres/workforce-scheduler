# Architecture

## System design

The application is a React/TypeScript single-page application backed by a Python FastAPI REST API and SQLite. Development uses the Vite development server and an API proxy. Production uses a multi-stage Docker build: Node builds the frontend, then a Python runtime serves the compiled assets and API from the same origin.

```mermaid
flowchart TD
    Browser[React browser application] --> API[FastAPI REST API and static serving]
    API --> Services[Scheduling and operational request services]
    Services --> ORM[SQLAlchemy]
    ORM --> DB[(SQLite persistent volume)]
```

## Data model

| Table | Responsibility |
| --- | --- |
| users | Authentication accounts and roles |
| employees | Employee records |
| customers | Customer details and postal codes |
| workdays | Employee shifts, daily area allocation and absence status |
| orders | Customer appointments and optional employee assignments |
| customer_employee_history | Completed visits by employee and customer |
| area_neighbours | Predefined neighbouring postal-code pairs |
| operational_requests | Pending operational exceptions and affected records |

SQLite foreign keys are enabled and write-ahead logging is used. SQLAlchemy manages database sessions and transactions. Initial schema creation and fictional data seeding occur at startup; normal restarts do not reset existing schedules.

## Recommendation logic

Recommendations are deterministic, not machine-learning predictions. For a selected appointment, the frontend evaluates each employee against absence status, shift boundaries and overlapping assignments in the current draft. Available employees rank ahead of unavailable employees. Within those groups, employees are sorted by area tier (local, neighbouring, distant), descending completed visits to the customer, then name. An existing assigned employee is pinned in the selected-appointment view. Automatic sorting can be disabled.

The backend independently validates assignment changes. Recommendations do not bypass scheduling constraints. No actual driving distance or route optimization is performed.

## Draft state and persistence

The frontend maintains a saved schedule and an editable draft. Assignment changes and pending-event resolutions are applied to the draft. Saving sends changed assignments and an optional event resolution to the backend. The backend evaluates proposed assignments, flushes updates, resolves the event and commits the transaction; failures roll back the transaction. Discard restores the saved state. Navigation protection warns about unsaved changes.

Event generation and demo reset are immediate server-side operations. Event generation is disabled while the current day has unsaved changes or a pending saved event. A pending event persists across refreshes. Rescheduling creates a proposed replacement order and its linked event together.

## Exception handling

- Day off: approval requires no remaining assignments for the affected employee; decline leaves the workday available.
- Sick leave: pending sickness blocks new assignments immediately; resolution requires no remaining assignments and marks the workday absent.
- Cancellation: the affected order cannot receive new assignments; confirmation removes it from the draft and saving deletes it from the database.
- Rescheduling: the original order cannot receive new assignments; resolution requires an unassigned original and an assigned replacement, then deletes the original order on save.

## Authentication

Manager authentication uses Argon2 password hashing and a signed JWT stored in an HTTP-only cookie. Protected scheduling and event operations require manager authorization. Secure cookies are configurable for HTTPS deployment. The public demonstration account is intentionally shared and must not be used for real business records.

## Scope and limitations

- Single active manager assumed; no optimistic concurrency enforcement or live synchronization between sessions. Shared demo visitors may interfere with one another.
- Fixed demonstration week and fictional data; no customer-facing booking, payroll or external integrations.
- Predefined geographical relationships; no GPS tracking, actual travel calculations or route optimization.
- Manual planning rather than automatic schedule optimization.
- One pending operational exception per day; resolved sickness and approved leave share the same absence flag.
- SQLite and startup schema creation are suitable for this demo; a production rollout would require a migration strategy, stronger access controls, concurrency handling and operational monitoring.

## Verification

The frontend production build passed TypeScript compilation and Vite bundling. Local container testing and manual testing of the scheduling and exception workflows were completed during development. This is not a claim of comprehensive automated test coverage, load testing or a security audit. Production deployment requires its own smoke tests.
