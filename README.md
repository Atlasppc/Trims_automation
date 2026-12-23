# Trims Automation

Trims Automation is a document-trimming tool. A FastAPI backend ingests documents from
configured sources (Google Drive, OneDrive, or direct upload), trims them, and exposes an
agent-generated summary; a React frontend provides a dashboard with source cards and a
summary panel.

## Repo layout

```
backend/    FastAPI service (health, upload, sources, agent summary, optional Supabase persistence)
frontend/   React + Vite + Tailwind dashboard
supabase/   SQL schema for optional Supabase persistence
docs/       Project documentation
```

## Backend setup

From `backend/`:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API listens on http://localhost:8000 by default. Interactive docs are available at
http://localhost:8000/docs.

Run the tests from `backend/`:

```powershell
pytest
```

(or `python -m pytest -q` for a quiet run).

## Frontend setup

From `frontend/`:

```powershell
npm install
npm run dev
```

The dev server runs on http://localhost:5173. Point it at the backend with
`VITE_API_URL` (defaults to http://localhost:8000; see `.env.example`).

Run the frontend tests:

```powershell
npm test
```

Build the production bundle:

```powershell
npm run build
```

## Deployment

### Backend (Render)

`backend/render.yaml` is a Render blueprint for the FastAPI service:

- Create a new Blueprint on Render and point it at this repository, setting the
  Blueprint Path to `backend/render.yaml`; Render then builds from the `backend`
  root directory.
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Set the environment variables in the Render dashboard (they are marked `sync: false`
  in the blueprint): `FRONTEND_ORIGIN` (the deployed frontend origin, for CORS),
  `SUPABASE_URL`, `SUPABASE_KEY`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_TENANT_ID`.

### Frontend (Cloudflare Pages)

`frontend/wrangler.toml` configures the Cloudflare Pages project. The `deploy` script
invokes the Wrangler CLI, which is not a project dependency, so install it first:

```powershell
npm install -g wrangler
```

Then, from `frontend/`:

```powershell
wrangler login
npm run deploy
```

`npm run deploy` builds the app and uploads `dist/` to Cloudflare Pages. Set
`VITE_API_URL` to the deployed Render URL before building so the frontend talks to the
production backend.

## Optional Supabase persistence

Supabase persistence is optional; the backend runs without it.

1. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
2. Set `SUPABASE_URL` and `SUPABASE_KEY` in the backend environment.

## Environment variables

See `.env.example` for the full list. The backend does not auto-load `.env` files:
export these values in your shell (or set them in the Render dashboard) before
starting the server.

| Variable | Used by | Description |
| --- | --- | --- |
| `FRONTEND_ORIGIN` | backend | Allowed CORS origin of the frontend |
| `MAX_UPLOAD_BYTES` | backend | Maximum accepted document size in bytes, for uploads and remote downloads (default 25 MB) |
| `SUPABASE_URL` | backend | Supabase project URL (optional) |
| `SUPABASE_KEY` | backend | Supabase API key (optional) |
| `GOOGLE_API_KEY` | backend | Google Drive access (optional) |
| `MS_CLIENT_ID` | backend | Microsoft Graph app registration client ID (required for OneDrive folder links) |
| `MS_CLIENT_SECRET` | backend | Microsoft Graph app registration client secret (required for OneDrive folder links) |
| `MS_TENANT_ID` | backend | Microsoft Graph app registration tenant ID (required for OneDrive folder links) |
| `VITE_API_URL` | frontend | Base URL of the backend API |

OneDrive folder links require a Microsoft Graph app registration: set `MS_CLIENT_ID`,
`MS_CLIENT_SECRET` and `MS_TENANT_ID` from an app registered in Microsoft Entra ID with
Graph application permissions on the shared drive. Google Drive public file links work
by default. Without the registration the OneDrive tab responds with a 502.
