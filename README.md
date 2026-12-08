# Pattern Arena

Pattern Arena is a real-time multiplayer serious game that helps students learn
to recognize software design patterns. A host creates a match, players join
teams, and teams answer timed challenges. After the match, the event history can
be reviewed in a step-by-step debrief.

This repository branch, `distribuzione`, is configured for deployment with
[Render](https://render.com/) and [Supabase](https://supabase.com/):

- **Render** hosts the React frontend as a Static Site and the FastAPI backend
  as a separate Web Service.
- **Supabase** provides the PostgreSQL database used by the backend to persist
  match events.

The backend connects to Supabase PostgreSQL directly with `psycopg`; the
application does not use the Supabase client SDK.

## Features

- Create matches with 1–8 rounds and a 10–120 second timer per round.
- Join a match using its short match ID, choose a team, and play together.
- Receive live match updates through WebSockets.
- Earn 100 points for a correct answer, with a 50-point speed bonus for
  answering in the first half of the round.
- Review the event timeline, score, and challenge explanations in the
  step-by-step debrief.
- Switch the interface between Italian and English.

The challenge catalog covers Singleton, Factory Method, Strategy, Observer,
Decorator, Adapter, State, and Command. These are the patterns taught by the
challenges; this does not mean that the application implements all of them as
GoF patterns.

## Technology stack

| Area | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite, React Router |
| Backend | Python 3.12, FastAPI, Uvicorn, Pydantic |
| Persistence | Supabase-hosted PostgreSQL, accessed with `psycopg` |
| Live updates | WebSockets |
| Frontend deployment | Render Static Site |
| Backend deployment | Render Web Service |

## Architecture

- **Event Sourcing:** domain events are appended to PostgreSQL's `events`
  table. The current match state and historical states are rebuilt by applying
  those events in order.
- **CQRS:** command handling and read/query operations are separated in the
  backend code, but run in the same service and use the same database.
- **Observer / publish-subscribe:** the backend's WebSocket connection manager
  broadcasts state updates to clients connected to a match.
- **Match state machine:** events drive the match through states such as
  `WAITING`, `RUNNING`, and `FINISHED`. This is a domain state machine, not a
  class-based implementation of the GoF State pattern.
- **Data access:** `PostgresEventStore` encapsulates event persistence, while
  the frontend's `api.ts` centralizes HTTP calls.

## Repository layout

```text
Backend/
  app/
    main.py          FastAPI routes, command handling, timers, and WebSockets
    domain.py        Domain events, match state, and event application
    event_store.py   PostgreSQL event persistence
    projections.py   Match and replay read models
    challenges.py    Challenge catalog used by the application
  requirements.txt   Python dependencies
Database/
  init.sql           PostgreSQL schema, indexes, and initial challenge rows
Frontend/
  src/
    App.tsx          React routes
    api.ts           HTTP client for the backend
    hooks/
      useWebSocket.ts
    pages/           Lobby, arena, and debriefing pages
  nginx.conf         Nginx proxy configuration for a containerized setup
  package.json       Frontend scripts and dependencies
.env.example         Safe template for the local database URL
```

The frontend uses `HashRouter`, so application routes are placed after `#`
(for example, `/#/arena/<match-id>`). The Render Static Site does not need
special rewrite rules for those routes.

## Database setup

Create a Supabase project, open its **SQL Editor**, and run
[`Database/init.sql`](Database/init.sql) against its PostgreSQL database. The
script creates the event and challenge tables and indexes, and inserts the
initial challenge rows.

Run the initialization script once on a fresh database. Its challenge `INSERT`
statements are not idempotent, so running it again can create duplicate
challenge rows. The live application currently reads challenge definitions
from `Backend/app/challenges.py`; it does not use the `challenges` table as its
catalog source.

Use the PostgreSQL connection string supplied by Supabase as `DATABASE_URL`.
Keep it private and configure it only for the backend. Do not put it in the
frontend, a `VITE_*` variable, or a committed file. If connecting directly from
Render is not supported by the selected Supabase connection, try Supabase's
Session Pooler connection string and retain the SSL parameters provided by
Supabase.

## Run locally

This branch does not contain a `docker-compose.yml` or Dockerfiles. The
`Frontend/nginx.conf` is present for a containerized proxy setup, but does not
by itself provide a runnable Docker deployment. For local development, run the
backend and frontend separately.

### Prerequisites

- Python 3.12
- Node.js and npm
- A Supabase PostgreSQL database initialized as described above

At the repository root, copy `.env.example` to `.env` and set `DATABASE_URL` to
your own Supabase connection string. Never commit the populated `.env` file.

Install backend dependencies and start the API from the repository root:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r Backend/requirements.txt
python -m uvicorn app.main:app --app-dir Backend --reload --host 0.0.0.0 --port 8000
```

In another terminal, install frontend dependencies and start Vite:

```powershell
Set-Location Frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. During local development, Vite proxies `/api`
requests to the backend and forwards `/ws` WebSocket connections.

Useful local endpoints:

- API documentation: https://backend-waq1.onrender.com/docs#/System
- Health check: <http://localhost:8000/health>

## Deploy on Render

Deploy two services from this repository and the `distribuzione` branch. Deploy
the backend first so its public URL is available when configuring the frontend.

### 1. Backend Web Service

Create a Render **Web Service** with these settings:

| Setting | Value |
|---|---|
| Root Directory | `Backend` |
| Runtime | Python |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Python version | `3.12.8` |
| Health Check Path | `/health` |

Add `DATABASE_URL` as a secret environment variable on this backend service,
using the PostgreSQL connection string from Supabase. Do not add it to the
Static Site.

After deployment, check `https://<backend-service>.onrender.com/health` and
`https://<backend-service>.onrender.com/docs`. The API root `/` is not a
frontend page and may return `404`.

### 2. Frontend Static Site

Create a Render **Static Site** with these settings:

| Setting | Value |
|---|---|
| Root Directory | `Frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| `VITE_API_URL` | Backend origin, e.g. `https://<backend-service>.onrender.com` |

Set `VITE_API_URL` to the backend's origin only—do not append `/api` or an
endpoint path. Vite embeds this value at build time, so trigger a new Static
Site deploy after changing it.

The browser sends REST requests to the configured backend origin and connects
to its WebSocket endpoint using `wss://`. For example:

```text
https://<frontend-site>.onrender.com/
https://<backend-service>.onrender.com/matches
wss://<backend-service>.onrender.com/ws/matches/<match-id>
```

Once both services are connected to the repository, Render can deploy updates
from the configured branch. Check the backend logs for API or database issues
and the browser's Network panel for failed HTTP or WebSocket requests.

## API reference

FastAPI's interactive API documentation is available at `/docs` on the backend.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/matches` | Create a match |
| `GET` | `/matches` | List matches |
| `GET` | `/matches/{match_id}` | Get the current match state |
| `POST` | `/matches/{match_id}/commands` | Submit a match command |
| `GET` | `/matches/{match_id}/replay` | Get the event timeline |
| `GET` | `/matches/{match_id}/replay/{step}` | Rebuild a match at a replay step |
| `GET` | `/challenges` | List challenges |
| `GET` | `/challenges/{challenge_id}` | Get one challenge |
| `WS` | `/ws/matches/{match_id}` | Receive live match updates |
| `GET` | `/health` | Check backend availability |

## Known limitations

- There is no authentication or authorization. Player identity, team, and host
  role are client-side session data, not verified accounts.
- Round timers and active WebSocket connections live in the backend process's
  memory. A restart interrupts active rounds and connections; persisted events
  remain in PostgreSQL.
- The backend currently allows cross-origin requests from any origin. Restrict
  CORS to the deployed frontend origin before using the service for a
  production audience.
- A Render service on a free plan may spin down after inactivity, delaying the
  first request after a pause.
- The application has not been designed for storing personal or sensitive
  information.
