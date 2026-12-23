# Trims_automation — Design Spec

Date: 2026-12-23
Status: Approved in chat; pending written-spec review

## Purpose

Dashboard agent for three business documents: the **factory plan**, the **meeting file** and the **trims file**. Each document can be supplied three ways:

1. **Upload** (direct file upload)
2. **Google Drive link** (fetch from a share link, live updates)
3. **OneDrive folder link** (fetch from a folder link, live updates)

The dashboard shows per-source status and an agent summary combining the three documents.

## Stack

| Layer | Choice | Deploy |
| --- | --- | --- |
| Frontend | React + Vite + TypeScript | Cloudflare Pages |
| Backend | FastAPI (Python) | Render |
| Database | Supabase (optional, extras only) | Supabase |

Supported file formats: Excel (.xlsx), CSV, Word (.docx), PDF.

## Repository layout

```
Trims_automation/
├─ frontend/
│  ├─ src/
│  │  ├─ pages/Dashboard.tsx
│  │  ├─ components/   # SourceCard, UploadTab, DriveTab, OneDriveTab, AgentSummary
│  │  ├─ lib/api.ts
│  │  └─ main.tsx
│  ├─ wrangler.toml
│  ├─ vite.config.ts
│  └─ package.json
├─ backend/
│  ├─ app/
│  │  ├─ main.py
│  │  ├─ api/          # upload, sources, agent, health routes
│  │  ├─ services/     # parsers, drive, onedrive, agent
│  │  ├─ models/       # pydantic schemas
│  │  └─ core/         # config, supabase client (optional)
│  ├─ tests/
│  ├─ requirements.txt
│  └─ render.yaml
├─ supabase/
│  └─ schema.sql
├─ .env.example
└─ README.md
```

## Backend API (FastAPI on Render)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Liveness probe |
| POST | `/api/upload` | Multipart upload; `role` = `factory_plan` \| `meeting` \| `trims` |
| POST | `/api/sources/drive` | Body: `{role, link}`; fetch a Drive file/folder share link |
| POST | `/api/sources/onedrive` | Body: `{role, link}`; fetch an OneDrive folder link |
| GET | `/api/sources/status` | Per-role source status: source kind, last synced, stale flag |
| POST | `/api/sources/refresh` | Re-fetch drive/onedrive sources (live updates) |
| GET | `/api/agent/summary` | Combined insight across the three documents |

Behavior notes:

- Parsers: openpyxl/pandas for xlsx/csv, python-docx for docx, pypdf for pdf.
- Drive/OneDrive: public share links work by default; OAuth / service-account / Graph credentials are read from env vars when provided.
- Live updates: on-demand polling (Refresh + optional interval) for the MVP. Webhook subscriptions (Drive push notifications, Graph subscriptions) are a later addition.
- Supabase is strictly optional: when `SUPABASE_URL` and `SUPABASE_KEY` are set, source snapshots and metadata are persisted; without them the app runs in memory only.
- CORS is restricted to the configured frontend origin.

## Frontend (React + Vite on Cloudflare Pages)

- Dashboard with three source cards: Factory Plan, Meeting File, Trims File.
- Each card has three tabs: Upload, Drive link, OneDrive folder.
- Per-card status chip (connected / last synced / stale) with a Refresh action.
- Agent summary panel consuming `/api/agent/summary`.
- `VITE_API_URL` points at the Render backend.

## Deployment

- **Render**: `render.yaml` blueprint declaring a Python web service; build `pip install -r requirements.txt`; start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- **Cloudflare**: Pages project configured in `wrangler.toml`; `npm run build` then `npm run deploy` (wrangler pages deploy). Environment variable `VITE_API_URL` set per environment.
- **Supabase**: run `supabase/schema.sql` in the SQL editor if optional persistence is wanted.

## Testing

- Backend: pytest for parsers (xlsx/csv/docx/pdf fixtures) and endpoint smoke tests (upload, status, summary).
- Frontend: vitest for the api client and card state transitions.

## Error handling

- Unsupported/corrupt files return 422 with the parser's reason.
- Drive/OneDrive fetch failures return 502 with source detail and leave the previous snapshot intact.
- The agent summary degrades gracefully: it reports which of the three documents are missing instead of failing.

## Out of scope (MVP)

- Webhook-based push updates
- Auth / multi-user accounts
- Rich agent LLM integration beyond a deterministic summary (an LLM hook can be added behind an env var later)
