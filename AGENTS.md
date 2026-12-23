<!-- PROJECTMEMORY:START -->
# ProjectMemory

This project is ProjectMemory-managed. Before work, read `.ai/STATE.md` and `.ai/HANDOVER.md`. After work, update them with the new state.
<!-- PROJECTMEMORY:END -->

# Trims_automation

Dashboard agent for three business documents: the factory plan, the meeting file and the trims file. Each document can be supplied by upload, Google Drive link or OneDrive folder link, with polling-based live updates.

## Stack

- Backend: FastAPI (Python 3.12) in `backend/`, deployed to Render
- Frontend: React 19 + Vite + TypeScript + Tailwind CSS 4 + GSAP in `frontend/`, deployed to Cloudflare Pages
- Database: Supabase, optional only (`supabase/schema.sql`); the app runs fully in memory without it

## Commands

- Backend tests: `python -m pytest -q` from `backend/`
- Backend dev: `uvicorn app.main:app --reload` from `backend/`
- Frontend tests: `npm test` from `frontend/`
- Frontend dev: `npm run dev` from `frontend/`
- Frontend build: `npm run build` from `frontend/`

## Conventions

- Roles are exactly `factory_plan | meeting | trims`
- Supported formats: `.xlsx`, `.csv`, `.docx`, `.pdf`; max upload 25 MB
- No emojis in code or output; no code comments unless required for clarity
- Icons: lucide-react only, `currentColor`; hover styles only via Tailwind `hover:` variants
- Spec and plan live in `docs/superpowers/`
