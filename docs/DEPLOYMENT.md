# Installation and deployment

## Local Docker installation

Install Docker and Docker Compose. From the repository root, copy `.env.example` to `.env` and configure a random `SECRET_KEY`. For local HTTP, use `COOKIE_SECURE=false`.

```sh
docker compose up --build -d
docker compose ps
docker compose logs --tail=80 app
```

Open http://localhost:8080. The health endpoint is http://localhost:8080/api/health. Demo login: `manager` / `demo123`.

The application listens on port 8000 inside the container and is published on host loopback port 8080. The named `scheduler_data` volume stores SQLite files. Startup automatically initializes and seeds an empty database. Normal restarts preserve data.

```sh
docker compose restart app
docker compose down
```

Do not use `docker compose down -v` unless you intend to delete the stored database. Use the Demo Control Panel reset to restore fictional records without deleting the volume.

## Local development without Docker

Use Python 3.12 and Node 22 (development versions: Python 3.12.10 and Node 22.21.0). Create a virtual environment and install `backend/requirements.txt`. Create `backend/.env` with a random `SECRET_KEY` and `COOKIE_SECURE=false`.

From the repository root, with the virtual environment activated:

```sh
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.app.main:app --reload
```

In another terminal:

```sh
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite. Its development proxy forwards API requests to the backend. To check the frontend production build, run `npm run build` in `frontend`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| SECRET_KEY | Required signing secret; generate a unique random value and never commit it. |
| COOKIE_SECURE | Set to `false` for local HTTP and `true` for HTTPS production. |

Docker Compose reads the root `.env`; direct backend development reads `backend/.env`. Both are excluded from Git. The default database path is `backend/data/scheduler.db` (inside the container, `/app/backend/data/scheduler.db`).

## Production deployment plan

The intended deployment uses a Linux VPS with Docker Compose and a host-level Caddy reverse proxy. These steps describe the proposed deployment; they are not a record of a verified public installation.

1. Install Docker, Compose and Caddy on the server.
2. Clone the repository and create the root `.env` with a fresh secret and `COOKIE_SECURE=true`.
3. Start the application with `docker compose up --build -d`.
4. Configure a DNS hostname pointing to the server and configure Caddy to proxy HTTPS requests to the loopback application port.

Example Caddy configuration (replace the hostname):

```caddyfile
scheduler.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

Allow the required HTTP/HTTPS ports through the firewall and restrict administrative SSH access. Do not expose the application port directly. This example assumes Caddy runs on the host, not inside a separate container. If deploying Caddy in Docker, use a shared Docker network and adjust the upstream accordingly.

## Deployment smoke tests

Verify HTTPS, login, weekly and daily views, assignment/save/discard, all four exception workflows, refresh persistence, restart persistence and demo reset. Check container logs and health status. Confirm that no real business data or secrets are present. The shared demonstration account and reset endpoint are unsuitable for production business use without additional controls.
