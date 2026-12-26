# Handover

Updated: 2026-12-24

## Where things stand

2026-12-25 local Task 2: backend tests 65 passed. Set ATLAS_SERVICE_KEY and have a trusted gateway supply both headers from server credentials and verified identity. Optional persistence needs backend/atlas_source_snapshots.sql in the Trims database. Task 3 should inject UserEngine from app.api.deps and test articles auth. No commit or deployment.

The Trims_automation build is complete and reviewed: FastAPI backend in `backend/` and React frontend in `frontend/`, with deployment configuration for Render (`backend/render.yaml`), Cloudflare Pages (`frontend/wrangler.toml`), env docs (`.env.example`), `README.md` and the optional Supabase schema (`supabase/schema.sql`).

Both sides are now live (2026-12-24): backend at `https://trims-automation-api.onrender.com`, frontend at `https://trims-automation-frontend.pages.dev`, CORS verified. Details and redeploy commands are in `.ai/STATE.md` (Deployment section).

The Trims_IDE engine is vendored under `backend/app/engine/` (meeting xlsx, bom/master/plan xlsb). Roles are now `meeting`, `bom`, `master`, `plan`. Backend tests (42) and frontend tests (8) pass; `npx tsc --noEmit` is clean. Verified end-to-end against the bundled sample workbooks: refresh job, status, summary, rows, detail and zip export all respond correctly.

## Task system (Atlas Tasks)

2026-12-25: Atlas Tasks Worker `61edeae5` fixes menu navigation and login return for `/import-plan`. Four live frontend browser tests passed with simulated auth/data. The Tasks importer still has Trims/Release slots instead of BOM/Master and does not analyze those inputs. See sibling `.ai/HANDOVER.md` for scope and verification.

2026-12-25: User chose D: track packing, goods readiness and dispatch independently. The sibling Atlas Tasks production workflow is deployed: separate packing/readiness/dispatch results with independent ageing, timing and alerts; PO/design/process/quantity tracking; trip-wise linked tasks; partial handovers; commitment revision history. Spec at `Task_management_application/docs/superpowers/specs/2026-12-24-production-trips-design.md`. Verified: 56 unit tests pass, build passes, isolated PostgreSQL fixture passes, Chromium e2e import→release passes at desktop and mobile widths. Committed and pushed to branch `ui-redesign-plan-import` as commit `82b6a3e`. Frontend live at `https://tasks.atlasppcworkflow.dpdns.org`; backend migration `20261225090000_production.sql` applied to Supabase project `cbilofenjsciqtxxmhhx`.

Cutting, sewing and packing: BT for planning, BD for release. User requests all four trip modes, with cumulative as a tentative default. When BD is blank, PPC can confirm and release manually; reconcile later without duplicate trips. Show what is pending and who needs to provide it. Automatic dependency assignment by department, factory and production location, with HOD fallback and visibility and PPC override. Partial handovers require receipt confirmation. Ageing from the meeting date and against each task's commitment. Option C: HOD or assignee confirms imported dates or revises with a reason, without PPC approval.

The task system repo (https://github.com/sk143sathyabusiness/atlas_ppc_task_management) was found; its schema is in `backend/supabase/migrations/20261216080000_init.sql`. A query for all tasks with aging, responsible person (creator and last reporter), detail (latest task_progress.note) and highlight (completed/overdue/behind_plan/status) was built; mapping details and the SQL are recorded in `.ai/STATE.md`.

That query is now migration `20261224120000_v_task_summary.sql` in the task repo and is live as `public.v_task_summary`. Full deployment status for Supabase project `cbilofenjsciqtxxmhhx` (19/19 migrations, 6 ACTIVE Edge Functions, 3 active pg_cron jobs, secrets, frontend at `https://tasks.atlasppcworkflow.dpdns.org`) is recorded in `.ai/STATE.md`.

## Next steps

1. Deploy Trims_automation when the user asks. Backend: Render Blueprint with path `backend/render.yaml`; set `FRONTEND_ORIGIN` to the frontend URL. Frontend: `npm run deploy` in `frontend/` after `npm install -g wrangler` and `wrangler login`; set `VITE_API_URL` to the Render URL.
   - DONE 2026-12-24: backend live at `https://trims-automation-api.onrender.com` (service `srv-dcmfdq61egvs73ea6k20`, health 200, `FRONTEND_ORIGIN` set and CORS verified); frontend live at `https://trims-automation-frontend.pages.dev` (Pages project `trims-automation-frontend`, `VITE_API_URL` baked in). Redeploy backend after env changes via `POST /services/{id}/deploys` (env edits do not restart on their own). Redeploy frontend: rebuild (`npm run build`) then `wrangler pages deploy ./dist --branch main`.
2. Optional Supabase for Trims_automation: run `supabase/schema.sql` and set `SUPABASE_URL` / `SUPABASE_KEY`. Use its own project - do not link it to `cbilofenjsciqtxxmhhx`.
3. OneDrive folder links need a Microsoft Graph app registration (`MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_TENANT_ID`); Google Drive public file links work without credentials.
4. Commit `backend/supabase/migrations/20261224120000_v_task_summary.sql` in the task repo when the user asks (currently untracked).

## Notes for the next agent

- This directory IS a git repository (branch `main`, remote `https://github.com/Atlasppc/Trims_automation.git`); latest commit `e81c79c`. Do not commit unless the user asks.
- Shell is PowerShell via the bash tool: no `&&`, `||`, `head`, `tail`, `grep`, `which`, `env`. Use `curl.exe`, `python -c`, or scripts under `/tmp/opencode/`. Read tool required before edit/write on existing files.
- Supabase CLI 3.8.0: always `--remote --yes`; SQL is a variadic positional arg; remote connection is flaky - retry with a large timeout.
- Deferred minor findings and every controller ruling are in the SDD ledger (`.superpowers/sdd/trims-automation/progress.md`).
- Backend tests: `python -m pytest -q` from `backend/`. Frontend tests: `npm test` from `frontend/`.
- The frontend report table component is `frontend/src/components/TrimsReport.tsx`; it consumes `/api/trims/rows`, `/api/trims/detail/{id}` and `/api/trims/status`.
