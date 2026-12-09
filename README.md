# Atlas Project

## Repository layout

- `backend/src/atlas_project/` contains the evolving Python project.
- `backend/playground/` contains class demos and standalone exercises.
- `backend/tests/` contains Python tests; `backend/pyproject.toml` owns Python tooling.
- `frontend/src/` contains the evolving Atlas React app.
- `frontend/playground/` contains standalone React demos, including Day 9.
- `data/` is shared by backend and frontend exercises.
- `docs/` contains course PDFs, notes, and archives.

## Run the Atlas app with Docker

Build and start the frontend, API, and streaming demo:

```powershell
docker compose up --build
```

Open the frontend at `http://localhost:8080`. The API is available at `http://localhost:8000/docs`; the stream demo listens on port `8001` and is proxied through the frontend.

To run in the background and follow logs:

```powershell
docker compose up --build -d
docker compose logs -f frontend backend stream
```

Stop and remove the containers and Compose network:

```powershell
docker compose down
```

## Day 9 guarded API and client

Start the backend in one terminal:

```powershell
uv sync --project backend
uv run --project backend uvicorn day9_api:app --app-dir backend/playground --reload --port 8002
```

Start the client in another terminal:

```powershell
npm.cmd install --prefix frontend/playground/askbox-app
npm.cmd run dev --prefix frontend/playground/askbox-app
```

The API reads `backend/.env`; the Vite proxy reads `frontend/.env`. Local env files are ignored by Git. Use the `.env.example` files as templates.

## Atlas app and streaming demos

Run the API, stream server, and Atlas frontend in separate terminals:

```powershell
uv run --project backend uvicorn atlas_project.docs_api:app --reload --port 8000
```

```powershell
uv run --project backend uvicorn stream_demo:app --app-dir backend/playground --reload --port 8001
```

```powershell
npm.cmd install --prefix frontend
npm.cmd run dev --prefix frontend
```

## Tests

```powershell
uv run --project backend pytest -c backend/pyproject.toml backend/tests
npm.cmd test --prefix frontend
npm.cmd test --prefix frontend/playground/askbox-app
```