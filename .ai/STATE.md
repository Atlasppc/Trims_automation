# State

Updated: 2026-12-24

## Project

Trims_automation - dashboard agent for the factory plan, meeting file and trims file, sourced via upload, Google Drive link or OneDrive folder link. The Trims_IDE engine (meeting xlsx, bom/master/plan xlsb workbooks) is vendored into the backend and exposed through `/api/trims/*` routes and a frontend report table.

## Status

- Complete. All plan tasks implemented and reviewed, final whole-branch review done, its fix wave re-reviewed clean.
- Verified last runs: backend `42 passed` (engine tests included); frontend `8 passed`; `npx tsc --noEmit` clean.
- Not deployed yet - deployment is pending the user's request (see HANDOVER).

## Layout

- `backend/` FastAPI app (`app/main.py`, `app/api/`, `app/services/`, `app/engine/`, `tests/`)
- `frontend/` React + Vite + TypeScript app (`src/components/`, `src/pages/`, `src/lib/`)
- `supabase/schema.sql` optional persistence schema
- `docs/superpowers/specs/` design spec; `docs/superpowers/plans/` implementation plan
- `.superpowers/sdd/trims-automation/` SDD workspace (ledger, briefs, reports, final fix report)

## Task system query (Atlas Tasks)

The task system repo (https://github.com/sk143sathyabusiness/atlas_ppc_task_management) schema was located in `backend/supabase/migrations/20261216080000_init.sql`. Tables: `tasks` (id, title, quantity, done, status, priority, planned_start, planned_end, created_by, created_at, updated_at), `task_progress` (task_id, delta_units, reported_by, note, created_at), `escalation_rules` (rule_type overdue/no_progress/behind_plan), `profiles` (id, email, full_name).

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

## Open items

- Deployment (Render backend, Cloudflare Pages frontend) when requested.
- Optional Supabase setup (`supabase/schema.sql` + env vars).
- Deferred minor findings are recorded in `.superpowers/sdd/trims-automation/progress.md`.
