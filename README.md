# Pattern Arena

Pattern Arena is a real-time multiplayer serious game for learning design patterns. A host creates a match, participants join teams, and everyone answers timed challenges. At the end of the match, players can review the event timeline in the debriefing/replay page.

The project runs in two environments:

1. **Local development:** Docker Compose runs the React frontend and FastAPI backend. PostgreSQL is hosted by Supabase.
2. **Online deployment:** Render hosts the frontend and backend as separate services. PostgreSQL is hosted by Supabase.

These are two deployment modes of the same application, not separate implementations.

## Features

- Create matches with 1–8 rounds and a 10–120 second duration per round.
- Join a match using an 8-character match ID.
- Play as a team and submit answers in real time.
- Earn points for correct answers and for fast responses.
- View team scores, player activity, and match state over WebSockets.
- Review the match step by step in the debriefing/replay view.
- Switch between Italian and English in the interface.
- Learn eight GoF design patterns: Singleton, Factory Method, Strategy, Observer, Decorator, Adapter, State, and Command.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, React Router |
| Backend | Python 3.12, FastAPI, Uvicorn, Pydantic |
| Database | PostgreSQL on Supabase |
| Database driver | psycopg 3 |
| Real-time communication | WebSockets |
| Local hosting | Docker Compose, Nginx |
| Cloud hosting | Render and Supabase |

## Architecture

### Event Sourcing

Game actions are stored as append-only events in the PostgreSQL `events` table. Examples include:

- `MatchCreated`
- `PlayerJoined`
- `MatchStarted`
- `RoundStarted`
- `AnswerSubmitted`
- `AnswerEvaluated`
- `RoundEnded`
- `MatchFinished`

The current match state is reconstructed by loading the events and applying them in sequence. The event history enables replay and debriefing.

### CQRS

The backend separates command and query responsibilities:

- Commands validate player actions and emit domain events.
- Queries rebuild match views, leaderboards, and replay steps from stored events.

CQRS is implemented as logical separation inside one FastAPI service and one database.

### State Machine

The match follows the domain state transitions:

```text
WAITING -> RUNNING -> FINISHED
```

`MatchState` and `apply_event()` implement these transitions. This is a domain state machine rather than an implementation of the GoF State pattern.

### Observer / Publish-Subscribe

The backend maintains WebSocket connections for each match and broadcasts state updates. The React `useMatchWebSocket` hook observes these updates and reconnects automatically with exponential backoff.

### Gateway / Repository

- `Frontend/src/api.ts` centralizes HTTP API calls.
- `PostgresEventStore` encapsulates PostgreSQL event reads and writes.
- Challenge definitions are loaded from `Backend/app/challenges.py`.

## Repository Structure

```text
Backend/
  Dockerfile
  requirements.txt
  app/
    main.py          FastAPI API, commands, timer, and WebSockets
    domain.py        Domain events and match state
    event_store.py   PostgreSQL event persistence
    projections.py   Lobby, arena, leaderboard, and replay views
    challenges.py    Challenge catalog
Database/
  init.sql           PostgreSQL event-store schema and challenge seed
Frontend/
  Dockerfile
  nginx.conf         Static hosting and local reverse proxy
  package.json
  src/
    App.tsx          React routes
    api.ts           Typed HTTP API gateway
    i18n.tsx         Italian and English translations
    hooks/
      useWebSocket.ts Real-time WebSocket hook
    pages/
      LobbyPage.tsx
      ArenaPage.tsx
      DebriefingPage.tsx
docker-compose.yml   Local container configuration
```

The frontend uses `HashRouter`. Internal routes therefore use URLs such as:

```text
/#/arena/<match-id>
/#/debriefing/<match-id>
```

## Main API

Interactive documentation is available from FastAPI at `/docs`.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/matches` | Create a match |
| `GET` | `/matches` | List matches |
| `GET` | `/matches/{match_id}` | Get the current match state |
| `POST` | `/matches/{match_id}/commands` | Send a game command |
| `GET` | `/matches/{match_id}/replay` | Get the complete replay timeline |
| `GET` | `/matches/{match_id}/replay/{step}` | Rebuild state at a replay step |
| `GET` | `/challenges` | List challenges without answers |
| `GET` | `/challenges/{challenge_id}` | Get challenge details |
| `WS` | `/ws/matches/{match_id}` | Receive real-time updates |
| `GET` | `/health` | Health check |

Supported command types include `JoinTeam`, `StartMatch`, `StartRound`, `SubmitAnswer`, and `FinishMatch`.

## Database Setup

The backend connects directly to PostgreSQL using `psycopg`; it does not use the Supabase SDK.

1. Create a Supabase project.
2. Open **Connect** and copy a PostgreSQL connection string.
3. Open the Supabase SQL Editor and execute `Database/init.sql` once.
4. Keep the database URL secret and provide it to the backend only.

`init.sql` creates the `events` and `challenges` tables and seeds challenge records. The seed `INSERT` statements are not idempotent, so do not run the complete seed script repeatedly against the same database.

> The application challenge catalog currently comes from `Backend/app/challenges.py`. The `challenges` table in `init.sql` is reference data and is not the runtime source used for the game.

## Local Setup with Docker

### Prerequisites

- Docker Desktop with Docker Compose
- A Supabase PostgreSQL database initialized with `Database/init.sql`

Create a `.env` file in the repository root:

```dotenv
DATABASE_URL=postgresql://username:password@host:5432/database?sslmode=require
```

Replace the example values with credentials from Supabase. URL-encode special characters in passwords. Never commit `.env`.

Start the application:

```bash
docker compose up --build
```

Open:

- Frontend: <http://localhost:3000>
- Backend API: <http://localhost:8000>
- Interactive API docs: <http://localhost:8000/docs>
- Health check: <http://localhost:8000/health>

In Docker mode:

- Browser REST requests use `/api` and are proxied to the backend by Nginx.
- Browser WebSocket requests use `/ws` and are upgraded to the backend.
- Match data remains in the external Supabase database.

Stop the containers:

```bash
docker compose down
```

To run containers with hot reload, the Compose configuration mounts `Backend/app` and starts Uvicorn with `--reload`.

## Manual Setup without Docker

### Backend

```bash
cd Backend
python -m venv .venv
```

Activate the virtual environment:

- Windows: `.venv\Scripts\activate`
- macOS/Linux: `source .venv/bin/activate`

Install dependencies and start the server:

```bash
pip install -r requirements.txt
set DATABASE_URL=postgresql://username:password@host:5432/database?sslmode=require
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

On macOS/Linux, set `DATABASE_URL` with `export DATABASE_URL=...` instead of `set`.

### Frontend

```bash
cd Frontend
npm ci
npm run dev
```

Vite serves the development frontend. With no `VITE_API_URL`, API calls use `/api` and WebSockets use the current host.

## Render Deployment

Deploy the backend first, because the frontend requires the backend URL.

### Backend Web Service

Create a Render **Web Service** from this repository:

| Setting | Value |
|---|---|
| Root Directory | `Backend` |
| Runtime | Python |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| `PYTHON_VERSION` | `3.12.8` |
| `DATABASE_URL` | Supabase PostgreSQL connection string |
| Health Check Path | `/health` |

If a direct Supabase connection is blocked or unstable on Render, use the Supabase **Session Pooler** connection. Keep all required TLS settings.

Verify the deployed backend:

```text
https://<backend-name>.onrender.com/health
https://<backend-name>.onrender.com/docs
```

The backend is an API service, so `/` may return `404`.

### Frontend Static Site

Create a Render **Static Site**:

| Setting | Value |
|---|---|
| Root Directory | `Frontend` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| `VITE_API_URL` | Public backend origin |

Example:

```dotenv
VITE_API_URL=https://pattern-arena-backend.onrender.com
```

`VITE_API_URL` must contain only the backend origin. Do not append `/api`, `/matches`, or a trailing slash.

This variable is embedded during the frontend build. A changed value requires a new frontend deployment.

The frontend generates WebSocket URLs by converting `https://` to `wss://` or `http://` to `ws://`. For example:

```text
wss://<backend-name>.onrender.com/ws/matches/<match-id>
```

## Environment Variables

| Variable | Location | Required | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Backend / Docker Compose | Yes | PostgreSQL connection string |
| `VITE_API_URL` | Frontend build | No for local Docker | Public backend origin for online deployment |

Never expose `DATABASE_URL` to the frontend or prefix it with `VITE_`.

## Playing a Match

1. Open the lobby.
2. Enter a match title, choose 1–8 rounds, and choose 10–120 seconds per round.
3. Create the match and share the generated 8-character match ID.
4. Other players open the lobby and enter the match ID, their name, and team.
5. The host starts the match.
6. The host starts each round and teams submit answers.
7. Open the debriefing page after the match is finished to review the replay.

The frontend stores player session information in `sessionStorage`. Opening an arena/debriefing URL directly does not create a player session. Players should join from the lobby in their own browser.

## Scoring

The backend awards points for an answer as follows:

- Incorrect answer: 0 points.
- Correct answer: 100 base points.
- Correct answer within the first half of the round: 50 additional speed bonus points.

The exact scoring implementation is handled in `Backend/app/main.py`.

## Testing and Validation

No automated test suite is currently configured. Before a release, validate at least:

1. Create a match and confirm `201 Created`.
2. Join with at least two teams.
3. Start a match and start a round.
4. Submit correct and incorrect answers.
5. Confirm live WebSocket updates.
6. Finish the match and open replay/debriefing.
7. Check `/health`, `/docs`, and the browser Network panel.

Useful Docker checks:

```bash
docker compose ps
docker compose logs backend
docker compose logs frontend
```

## Known Limitations

- There is no authentication or authorization system.
- Host and player roles are controlled by frontend session state.
- WebSocket connections and round timers are held in backend memory. Restarting the backend disconnects clients and clears in-memory timers.
- Events are persisted in PostgreSQL, so replay data remains available after a restart.
- Render free instances may spin down during inactivity, causing a slower first request.
- The database seed is not fully idempotent.
- Development-grade CORS/configuration settings may need hardening before production use.

## License

Add a license file if this project will be redistributed or published under specific terms.
