# Pattern Arena

Pattern Arena is a real-time multiplayer serious game for practicing how to recognize and apply design patterns. Players take on challenges, follow matches live, and review each step during the debriefing.

## Architecture

- **Frontend:** React and TypeScript, built with Vite and served by Nginx.
- **Backend:** REST API and WebSocket services built with FastAPI.
- **Database:** PostgreSQL 16, used to store match events.
- **Communication:** Nginx serves the frontend and proxies API and WebSocket requests to the backend.

## Run with Docker

### Prerequisites

- Docker Desktop installed and running.
- Docker Compose v2, included with recent versions of Docker Desktop.
- Git, if you have not cloned the repository yet.

### 1. Open the project directory

If you already have the repository, open PowerShell in the project root, the directory containing `docker-compose.yml`. Otherwise:

```powershell
git clone https://github.com/teo0000/Poliba.git
cd Poliba
```

To use the Docker branch after cloning:

```powershell
git switch docker
```

### 2. Build and start the services

Run this command from the project root:

```powershell
docker compose up --build
```

The first startup may take a few minutes while Docker downloads the images and builds the frontend and backend. Compose starts PostgreSQL, waits for the database to become healthy, and then starts the other services. `Database/init.sql` is run automatically only when the database volume is created for the first time.

Once the services are ready, open:

- **Application:** [http://localhost:3000](http://localhost:3000)
- **Interactive API documentation:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Backend health status:** [http://localhost:8000/health](http://localhost:8000/health)

To run the containers in the background:

```powershell
docker compose up --build -d
```

### Useful commands

Run these commands from the directory containing `docker-compose.yml`:

```powershell
# Check service status
docker compose ps

# Follow logs from all services
docker compose logs -f

# Follow logs from one service (db, backend, or frontend)
docker compose logs -f backend

# Stop and remove containers and the network, while keeping database data
docker compose down
```

To rebuild the images after changing the project:

```powershell
docker compose up --build
```

To also delete the persistent database data:

```powershell
docker compose down --volumes
```

> **Warning:** `docker compose down --volumes` permanently deletes the data stored in the PostgreSQL volume. The database will be initialized from scratch the next time it starts.

## Ports and services

| Service | Host port | Description |
| --- | ---: | --- |
| Frontend | `3000` | Web application served by Nginx |
| Backend | `8000` | FastAPI and WebSocket services |
| PostgreSQL | `5432` | Database, exposed on the host for development and debugging |

The frontend proxies `/api/` requests to the backend and handles WebSocket connections through `/ws/`. Key backend endpoints include `/matches`, `/challenges`, and `/ws/matches/{match_id}`. See `/docs` for the complete API documentation.

## Database configuration

The backend connects to PostgreSQL using the `DATABASE_URL` environment variable set in `docker-compose.yml`. The database container receives its database name, user, and password through the `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` environment variables, also configured there.

Within the Docker network, the backend connects to the database using the service hostname `db`. Update the environment variable values in `docker-compose.yml` if you need different local settings. These credentials are for local development only and must not be reused in production.

## Development notes

The service configuration is in [`docker-compose.yml`](./docker-compose.yml). The backend mounts `Backend/app` into its container to make code changes easier during development. The frontend is built into a static bundle during the Docker image build and served by Nginx.

## Troubleshooting

- **Docker is not running:** Start Docker Desktop and try again.
- **A port is already in use:** Free the port or change the corresponding port mapping in `docker-compose.yml`.
- **A service fails to start:** Check `docker compose ps` and inspect the logs with `docker compose logs -f`.
- **The database does not reflect changes to `Database/init.sql`:** The script only runs when the volume is first created. To reinitialize the database, stop the services with `docker compose down --volumes` and start them again.
