# State

Updated: 2026-12-24

## Project

Trims_automation - dashboard agent for the factory plan, meeting file and trims file, sourced via upload, Google Drive link or OneDrive folder link. The Trims_IDE engine (meeting xlsx, bom/master/plan xlsb workbooks) is vendored into the backend and exposed through `/api/trims/*` routes and a frontend report table.

## Status

2026-12-25 local branch ppc-atlas-engine: Phases 1-3 core implemented (auth/session isolation, articles endpoint, WH reconciliation, stages) plus Phase 4 core (per-user in-memory trim receipts API, BOM coverage on articles, /api/trims/receipt + /confirm + /receipts). Backend 90 passed. Uncommitted/undeployed. Ruling: receipts in-memory per-user (Render restart loses); coverage required qty = ordered qty when >0 else presence marker because BOM has no per-trim qty column.

- Complete. All plan tasks implemented and reviewed, final whole-branch review done, its fix wave re-reviewed clean.
- Verified last runs: backend `42 passed` (engine tests included); frontend `8 passed`; `npx tsc --noEmit` clean.
- Deployed 2026-12-24 (both sides live, see Deployment below).

## Deployment (live, verified 2026-12-24)

Backend - Render web service created via Render API (no GitHub integration):

- Service `trims-automation-api`, id `srv-dcmfdq61egvs73ea6k20`, region singapore, python, free plan, rootDir `backend`, branch `main`, commit `e81c79c`.
- URL `https://trims-automation-api.onrender.com` - `/api/health` returns 200 `{"status":"ok"}`.
- Env var `FRONTEND_ORIGIN=https://trims-automation-frontend.pages.dev` (PUT `/services/{id}/env-vars/{key}`; env changes do NOT auto-restart - trigger `POST /services/{id}/deploys`, deploy `dep-dcmfhajl550s738hkr8g`).
- CORS verified: `access-control-allow-origin` echoes the Pages origin.
- Render API: `Authorization: Bearer $RENDER_API_KEY` (User-scope env var, read via `winreg`); owner `tea-dcd1tc49v7es738m1rfg`. Payload quirks: list endpoints return arrays of `{cursor, owner|service}` wrappers; body field `ownerID`; `rootDir` top-level; env-vars endpoint is PUT with `{"value": ...}` body. Helper script `render_api.py` (temp dir) has `whoami|list|create|get|deploys|wait|setenv|listenv`.

Frontend - Cloudflare Pages:

- Project `trims-automation-frontend` (wrangler 4.129.1, OAuth), URL `https://trims-automation-frontend.pages.dev` - HTTP 200.
- Built with `frontend/.env` `VITE_API_URL=https://trims-automation-api.onrender.com` (baked into `dist/assets/*.js`); deployed via `wrangler pages deploy ./dist --branch main`.
- Preview deployment `https://c15df9db.trims-automation-frontend.pages.dev`.

## Layout

- `backend/` FastAPI app (`app/main.py`, `app/api/`, `app/services/`, `app/engine/`, `tests/`)
- `frontend/` React + Vite + TypeScript app (`src/components/`, `src/pages/`, `src/lib/`)
- `supabase/schema.sql` optional persistence schema
- `docs/superpowers/specs/` design spec; `docs/superpowers/plans/` implementation plan
- `.superpowers/sdd/trims-automation/` SDD workspace (ledger, briefs, reports, final fix report)

## Task system query (Atlas Tasks)

2026-12-25: Sibling Atlas Tasks routing fix deployed (`61edeae5`): Import plan now opens `/import-plan`, Factory plan only opens `/import`. Live frontend navigation and four separate file selections verified with simulated Supabase responses. The Tasks importer still reads only Meeting and Factory Plan; integrating BOM and Master remains outstanding.

2026-12-25: Option D confirmed for ex-factory tracking. Atlas specification now covers independent packing completion, goods readiness and physical dispatch results, with separate ageing, timing and alerts.

Review update: the Atlas Tasks production workflow is deployed in the sibling Task_management_application repo (commit `82b6a3e`, branch `ui-redesign-plan-import`). It compares fabric, WH, production and trims to PO demand and defines PP/ex-factory clocks and priority alerts. In 3,042 sampled running rows, F has dates throughout and 2,600 BT formulas directly reference W, AC or AG. Trims status is distinct from physical receipt evidence. Verified: 56 unit tests pass, build passes, isolated PostgreSQL fixture passes, Chromium e2e import→release passes at desktop and mobile widths. BT often copies fabric receipts; trims status alone cannot prove quantity. Frontend live at `https://tasks.atlasppcworkflow.dpdns.org`; backend migration `20261225090000_production.sql` applied to Supabase project `cbilofenjsciqtxxmhhx`.

Confirmed dependency assignment rule: automatically identify the responsible user by department, factory and production location. Fall back to the department HOD, maintain HOD visibility and allow PPC to override.

Confirmed partial handovers: the receiving department confirms receipt before processing that quantity. Each trip and task needs ageing from the meeting date (likely Sheet1 A, PP MEETING DATE) and tracking against the commitment made by its HOD or responsible person. Keep delays waiting on others visible.

Commitment rule (option C): import the Meeting File date as the initial date. The HOD or responsible person confirms it or revises it with a mandatory reason. No PPC approval is required. Retain the original and revision history.

Atlas Tasks workflow discovery: a trip is a warehouse fabric issue batch. The user confirmed that Meeting File Sheet1 BT (WH QTY) is for planning and BD (WH ISSUED QTY) drives production task release. Support cumulative totals (likely, unconfirmed), overwritten per-trip values, separate trip rows and manual PPC allocation. BD was blank in all 3,042 RUNNING rows with order numbers examined through row 15,000 of the bundled sample. When BD is blank, PPC can manually confirm and release quantities, then reconcile when BD arrives. Indicate what is needed and who must provide it whenever a task depends on another person.

The task system repo (https://github.com/sk143sathyabusiness/atlas_ppc_task_management) schema was located in `backend/supabase/migrations/20261216080000_init.sql`. Tables: `tasks` (id, title, quantity, done, status, priority, planned_start, planned_end, created_by, created_at, updated_at), `task_progress` (task_id, delta_units, reported_by, note, created_at), `escalation_rules` (rule_type overdue/no_progress/behind_plan), `profiles` (id, email, full_name).

The best query below is now shipped as migration `20261224120000_v_task_summary.sql` in the task repo (`backend/supabase/migrations/`), applied to remote as `public.v_task_summary` with grants to `authenticated` and `anon`.

Best query (all tasks; aging = days since created_at; responsible for detail = last reporter; highlight = completed/overdue/behind_plan/status; cause/detail do not exist as columns in the schema, so detail = latest task_progress.note and cause = highlight):

```sql
select
  t.id,
  t.title,
  t.status,
  t.quantity,
  t.done,
  t.priority,
  t.created_at,
  round(extract(epoch from (now() - t.created_at)) / 86400.0)::int as aging_days,
  p.full_name as creator,
  (select pr.full_name
     from public.task_progress tp
     join public.profiles pr on pr.id = tp.reported_by
    where tp.task_id = t.id
    order by tp.created_at desc
    limit 1) as last_reporter,
  (select tp.note
     from public.task_progress tp
    where tp.task_id = t.id
    order by tp.created_at desc
    limit 1) as detail,
  case
    when t.status = 'completed' then 'completed'
    when t.planned_end is not null and t.planned_end < current_date then 'overdue'
    when t.done < t.quantity then 'behind_plan'
    else t.status
  end as highlight
from public.tasks t
join public.profiles p on p.id = t.created_by
order by aging_days desc;
```

## Atlas Tasks deployment status (verified 2026-12-24)

Project: Supabase "task management system", ref `cbilofenjsciqtxxmhhx`, endpoint `https://cbilofenjsciqtxxmhhx.supabase.co` (production/linked).

- Migrations: 19/19 local == remote (`20261216080000` .. `20261224120000_v_task_summary.sql`).
- Edge Functions: 6/6 ACTIVE with `verify_jwt: true` - `reminder-cron` v3, `invite-user` v1, `escalation-cron` v3, `morning-digest` v3, `add-user` v5, `delete-user` v2.
- pg_cron: 3 active jobs, all `net.http_post` with Vault `service_role_key` (secret present) - `atlas-morning-digest` `0 3 * * 1-5`, `atlas-reminder-cron` `0 * * * *`, `atlas-escalation-cron` `15 * * * *`.
- Secrets present: SITE_URL, SMTP_*, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, JWKS/publishable/secret keys. No WhatsApp token secret.
- Frontend: Cloudflare Worker (wrangler, not Pages), custom domain `https://tasks.atlasppcworkflow.dpdns.org` - HTTP 200. `.env` has `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TZ=Asia/Kolkata`.
- Side-effects cleaned: Trims_automation no longer linked to `cbilofenjsciqtxxmhhx`; duplicate migrations and `.temp/` removed; working tree clean.

Note: `supabase db push` must be run with `--remote --yes` from `Task_management_application/backend`; the CLI defaults to local (`127.0.0.1:54322`, Docker not running). Remote connection is flaky - retry with a 120000-300000 ms timeout. SQL statements use the variadic positional arg (`supabase db query --remote --yes "select ..."`), not `--command`.

## Open items

- Optional Supabase setup for Trims_automation (`supabase/schema.sql` + env vars) - its own project, not `cbilofenjsciqtxxmhhx`. Currently unconfigured: backend runs fully in memory.
- Task system: `backend/supabase/migrations/20261224120000_v_task_summary.sql` is untracked in git - commit when asked.
- Deferred minor findings are recorded in `.superpowers/sdd/trims-automation/progress.md`.
- `.ai/STATE.md` and `.ai/HANDOVER.md` are modified but uncommitted - commit when asked.
