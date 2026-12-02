# Workforce Scheduler

A full-stack workforce scheduling application for cleaning and other field-service businesses. It helps managers allocate customer appointments, identify suitable employees and respond to operational exceptions through an interactive timetable.

## Features

- Weekly overview of demand, staffing capacity and unassigned appointments.
- Daily planning with customer and employee timelines, city and postal-code filters.
- Employee recommendations based on availability, geographical proximity and previous customer visits.
- Manual assignment, reassignment and unassignment with optional automatic employee sorting.
- Explicit save and discard workflow with unsaved-change navigation protection.
- Four operational exception workflows: day-off requests, sick leave, cancellation and rescheduling.
- Demo controls for generating exceptions and resetting fictional data.
- Manager authentication and English/Finnish interface support.

## Quick start

Requirements: Docker with Docker Compose and Git. From the repository root, create a `.env` file using `.env.example` as a template. Set `SECRET_KEY` to a random secret (for example, generate one using `python -c "import secrets; print(secrets.token_hex(32))"`). Keep `COOKIE_SECURE=false` for local HTTP testing.

```sh
docker compose up --build -d
```

Open http://localhost:8080 and sign in with the demonstration credentials:

| Username | Password |
| --- | --- |
| manager | demo123 |

The database is initialized automatically on first startup. Existing schedules are preserved across normal restarts. All demonstration records are fictional.

## Try the demo

1. Open a day from the weekly overview and select a service area (02100 is the main demonstration area).
2. Select an unassigned appointment and inspect the recommended employees.
3. Assign an available employee, then save the schedule. Alternatively, discard the draft.
4. Generate an operational exception using the Demo Control Panel, resolve it manually and save the result.
5. Reset the demo when you want to restore the initial dataset.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, i18next |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy |
| Database | SQLite |
| Authentication | Argon2 password hashing, JWT in an HTTP-only cookie |
| Packaging | Multi-stage Docker build, Docker Compose |

The production container serves the compiled React application and REST API from FastAPI. SQLite data is stored in a persistent Docker volume.

## Documentation

- [Business model and assumptions](docs/BUSINESS_MODEL.md)
- [Architecture and technical decisions](docs/ARCHITECTURE.md)
- [Installation and deployment](docs/DEPLOYMENT.md)

## Project scope

This is a functional demonstration, not a production workforce management system. It uses a fixed demonstration week, fictional records, simplified geographical relationships and a single-active-manager workflow. Recommendations assist human decisions rather than automatically optimizing schedules. The shared demo account and reset functionality are intended only for fictional data.
