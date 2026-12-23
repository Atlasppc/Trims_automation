# Trims_automation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a dashboard agent for three business documents (factory plan, meeting file, trims file) sourced via upload, Google Drive link or OneDrive folder link, with a FastAPI backend on Render, a React frontend on Cloudflare Pages, and optional Supabase persistence.

**Architecture:** Monorepo with `frontend/` (React + Vite + TypeScript, Tailwind CSS 4, motion animations, lucide-react icons) and `backend/` (FastAPI with injectable services: parsers, remote fetchers, source store, agent summary). Supabase is used only through an optional repository behind env vars. Live updates are on-demand polling.

**Tech Stack:** Python 3.12, FastAPI, uvicorn, httpx, openpyxl, python-docx, pypdf, pytest; React 19, Vite, TypeScript, Tailwind CSS 4, GSAP (`gsap` + `@gsap/react`, ScrollTrigger), lucide-react, vitest + Testing Library.

**Spec:** docs/superpowers/specs/2026-12-23-trims-automation-design.md

## Global Constraints

- Roles are exactly `factory_plan | meeting | trims`.
- Supported formats: `.xlsx`, `.csv`, `.docx`, `.pdf`; anything else is a 422.
- Max upload size: 25 MB (`MAX_UPLOAD_BYTES = 25 * 1024 * 1024`); larger is a 413.
- Supabase is strictly optional: with `SUPABASE_URL`/`SUPABASE_KEY` unset, no network is attempted and the app runs in memory.
- CORS only for `FRONTEND_ORIGIN` (default `http://localhost:5173`).
- Live updates are on-demand polling only (Refresh button + optional interval); no webhooks.
- Frontend env: `VITE_API_URL` (default `http://localhost:8000`).
- Icons: one library (lucide-react), `currentColor` only; hover styles only via Tailwind 4 `hover:` (compiles under `@media (hover: hover)`); scrollable panels get `overscroll-behavior: contain`.
- This directory is not a git repo: commit steps are omitted. If you later `git init`, commit after each task using the task title as the message.

## Review Focus

1. A file whose extension lies (`.pdf` containing garbage) must return 422 with the parser's reason, never a 500 crash.
2. Empty or header-only spreadsheets must parse to empty tables, not raise.
3. A Drive/OneDrive link that is private or expired must return 502, keep the previous snapshot, and leave its `last_synced` unchanged.
4. The agent summary with zero or one documents must list the missing roles and still return 200.
5. An oversized upload must be rejected with 413 without buffering the whole file in memory.

---

### Task 1: Backend scaffold, config and health endpoint

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/app/__init__.py`, `backend/app/core/__init__.py`, `backend/app/core/config.py`
- Create: `backend/app/main.py`
- Create: `backend/app/api/__init__.py`
- Test: `backend/tests/test_health.py`

**Interfaces:**
- Produces: `get_settings() -> Settings` (dataclass with `frontend_origin: str`, `max_upload_bytes: int`, `supabase_url: str | None`, `supabase_key: str | None`, `google_api_key: str | None`, `ms_client_id: str | None`, `ms_client_secret: str | None`, `ms_tenant_id: str | None`, `poll_interval_seconds: int`), read from env on each call; `create_app() -> FastAPI` in `app/main.py` with module-level `app = create_app()`.

- [ ] **Step 1: Create `backend/requirements.txt`**

```
fastapi
uvicorn[standard]
python-multipart
httpx
openpyxl
python-docx
pypdf
pytest
```

- [ ] **Step 2: Write the failing test** in `backend/tests/test_health.py`

```python
from fastapi.testclient import TestClient
from app.main import app

def test_health_returns_ok():
    client = TestClient(app)
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

- [ ] **Step 3: Run it and verify it fails**

Run: `python -m pytest tests/test_health.py -q` (from `backend/`)
Expected: FAIL, `ModuleNotFoundError: No module named 'app'` or import of `app.main`.

- [ ] **Step 4: Implement**

`app/core/config.py`: `@dataclass Settings` with the fields above, defaults `frontend_origin="http://localhost:5173"`, `max_upload_bytes=25 * 1024 * 1024`, `poll_interval_seconds=300`, others `None`; `get_settings()` reads `os.environ` each call.
`app/main.py`: `create_app()` builds `FastAPI(title="Trims Automation API")`, adds `CORSMiddleware` with `allow_origins=[settings.frontend_origin]`, exposes `GET /api/health` returning `{"status": "ok"}`.

- [ ] **Step 5: Run test to verify it passes**

Run: `python -m pytest tests/test_health.py -q`
Expected: `1 passed`

---

### Task 2: Document parsers (csv, xlsx, docx, pdf)

**Files:**
- Create: `backend/app/services/__init__.py`, `backend/app/services/parsers.py`
- Test: `backend/tests/test_parsers.py`

**Interfaces:**
- Produces: `Role = Literal["factory_plan", "meeting", "trims"]`; `SUPPORTED_EXTENSIONS: set[str]`; dataclass `ParsedDocument(role: Role, filename: str, text: str, tables: list[list[list[str]]], metadata: dict[str, str], parsed_at: str)`; exceptions `UnsupportedFileError`, `ParseError`; `parse_document(role: Role, filename: str, data: bytes) -> ParsedDocument`.

- [ ] **Step 1: Write the failing tests** in `backend/tests/test_parsers.py`

```python
import io
import openpyxl
import pytest
from docx import Document
from app.services.parsers import parse_document, ParseError, UnsupportedFileError

CSV_BYTES = b"model,trim,color\nX1,base,red\nX1,sport,blue\n"

MINIMAL_PDF = (b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n"
               b"2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n"
               b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\n"
               b"trailer<</Root 1 0 R>>\n%%EOF\n")

def _xlsx_bytes() -> bytes:
    wb = openpyxl.Workbook(); ws = wb.active
    ws.append(["line", "qty"]); ws.append(["A", 10])
    buf = io.BytesIO(); wb.save(buf); return buf.getvalue()

def _docx_bytes() -> bytes:
    doc = Document(); doc.add_paragraph("Meeting notes"); doc.add_paragraph("Action: ship trims")
    buf = io.BytesIO(); doc.save(buf); return buf.getvalue()

def test_parse_csv_returns_table():
    doc = parse_document("trims", "trims.csv", CSV_BYTES)
    assert doc.tables[0][0] == ["model", "trim", "color"]
    assert "X1" in doc.text

def test_parse_xlsx_returns_table():
    doc = parse_document("factory_plan", "plan.xlsx", _xlsx_bytes())
    assert doc.tables[0] == [["line", "qty"], ["A", "10"]]

def test_parse_docx_returns_text():
    doc = parse_document("meeting", "meeting.docx", _docx_bytes())
    assert "Meeting notes" in doc.text

def test_parse_pdf_returns_document():
    doc = parse_document("meeting", "meeting.pdf", MINIMAL_PDF)
    assert doc.filename == "meeting.pdf"

def test_empty_csv_parses_to_empty_table():
    doc = parse_document("trims", "empty.csv", b"")
    assert doc.tables == [[]]

def test_unsupported_extension_raises():
    with pytest.raises(UnsupportedFileError):
        parse_document("trims", "trims.txt", b"hello")

def test_lying_extension_raises_parse_error():
    with pytest.raises(ParseError):
        parse_document("meeting", "meeting.pdf", b"not a pdf")
```

- [ ] **Step 2: Run and verify failure**

Run: `python -m pytest tests/test_parsers.py -q`
Expected: FAIL on import of `app.services.parsers`.

- [ ] **Step 3: Implement `parse_document`**

Dispatch on `Path(filename).suffix.lower()`: `.csv` via `csv.reader` over decoded text (`utf-8`, `errors="replace"`); `.xlsx` via `openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)` collecting each sheet as stringified rows; `.docx` via `python-docx` paragraphs plus each table's rows; `.pdf` via `pypdf.PdfReader(io.BytesIO(data))` page `extract_text()`. Unknown suffix raises `UnsupportedFileError`; any parser exception is wrapped in `ParseError(f"{filename}: {exc}")`. `text` joins paragraphs/rows with newlines; `metadata` holds `{"sheets": ...}` or `{"pages": ...}` counts when known; `parsed_at` is `datetime.now(timezone.utc).isoformat()`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `python -m pytest tests/test_parsers.py -q`
Expected: `7 passed`

---

### Task 3: Source store and upload endpoint

**Files:**
- Create: `backend/app/services/store.py`
- Create: `backend/app/api/upload.py`
- Modify: `backend/app/main.py` (include router)
- Test: `backend/tests/test_upload.py`

**Interfaces:**
- Consumes: `parse_document`, `ParsedDocument`, `Role` from Task 2; `get_settings` from Task 1.
- Produces: dataclass `SourceSnapshot(role, source_kind: Literal["upload", "drive", "onedrive"], location: str, last_synced: datetime | None, document: ParsedDocument | None, last_error: str | None)`; `SourceStatus` pydantic model `{role, source_kind, location, last_synced, has_document, last_error}`; `SourceStore` with `set_snapshot(snapshot: SourceSnapshot) -> None`, `get(role: Role) -> SourceSnapshot | None`, `statuses() -> dict[Role, SourceStatus]`; `router` in `app/api/upload.py` with `POST /api/upload` (multipart fields `role`, `file`) returning `SourceStatus`.

- [ ] **Step 1: Write the failing tests** in `backend/tests/test_upload.py`

```python
from fastapi.testclient import TestClient
from app.main import app

def test_upload_csv_sets_source():
    client = TestClient(app)
    response = client.post("/api/upload", data={"role": "factory_plan"},
                           files={"file": ("plan.csv", b"line,qty\nA,1\n", "text/csv")})
    assert response.status_code == 200
    body = response.json()
    assert body["source_kind"] == "upload"
    assert body["has_document"] is True

def test_upload_invalid_role_is_422():
    client = TestClient(app)
    response = client.post("/api/upload", data={"role": "nope"},
                           files={"file": ("plan.csv", b"a,b\n", "text/csv")})
    assert response.status_code == 422

def test_upload_unsupported_file_is_422():
    client = TestClient(app)
    response = client.post("/api/upload", data={"role": "trims"},
                           files={"file": ("trims.txt", b"hello", "text/plain")})
    assert response.status_code == 422

def test_upload_oversized_is_413():
    client = TestClient(app)
    big = b"a" * (25 * 1024 * 1024 + 1)
    response = client.post("/api/upload", data={"role": "trims"},
                           files={"file": ("big.csv", big, "text/csv")})
    assert response.status_code == 413

def test_status_lists_all_three_roles():
    client = TestClient(app)
    body = client.get("/api/sources/status").json()
    assert set(body.keys()) == {"factory_plan", "meeting", "trims"}
```

- [ ] **Step 2: Run and verify failure**

Run: `python -m pytest tests/test_upload.py -q`
Expected: FAIL (route/endpoint missing).

- [ ] **Step 3: Implement store and upload**

`store.py`: `SourceStore` keeps `dict[Role, SourceSnapshot]`; `statuses()` returns an entry for every role (missing roles have `source_kind=None`, `has_document=False`). Expose a module-level `store = SourceStore()` and add `GET /api/sources/status` returning `statuses()` (in `upload.py` for now).
`upload.py`: `POST /api/upload` accepts `role: Role = Form(...)`, `file: UploadFile = File(...)`; read in 1 MB chunks accumulating to a `bytearray`, returning 413 as soon as total exceeds `settings.max_upload_bytes`; map `UnsupportedFileError`/`ParseError` to 422 with `detail=str(exc)`; on success `store.set_snapshot(SourceSnapshot(role=role, source_kind="upload", location=file.filename, last_synced=datetime.now(timezone.utc), document=parsed, last_error=None))` and return the `SourceStatus`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `python -m pytest tests/test_upload.py -q`
Expected: `5 passed`

---

### Task 4: Drive/OneDrive fetchers and sources endpoints

**Files:**
- Create: `backend/app/services/remote.py`
- Create: `backend/app/api/sources.py`
- Modify: `backend/app/main.py` (wire fetchers into `app.state.drive_fetcher` / `app.state.onedrive_fetcher`, include router)
- Test: `backend/tests/test_sources.py`

**Interfaces:**
- Consumes: `parse_document` (Task 2), `SourceStore` (Task 3), `get_settings` (Task 1).
- Produces: dataclass `RemoteFile(name: str, data: bytes)`; `Protocol RemoteFetcher` with `async def fetch(self, link: str) -> list[RemoteFile]`; `DriveFetcher(http: httpx.AsyncClient, api_key: str | None)`; `OneDriveFetcher(http: httpx.AsyncClient, client_id: str | None, client_secret: str | None, tenant_id: str | None)`; `extract_drive_file_id(link: str) -> str | None`; `extract_onedrive_share_url(link: str) -> str | None`; routes `POST /api/sources/drive` and `POST /api/sources/onedrive` (body `{"role": Role, "link": str}`) returning `SourceStatus`; `POST /api/sources/refresh` returning `dict[Role, SourceStatus]`.

- [ ] **Step 1: Write the failing tests** in `backend/tests/test_sources.py`

```python
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.services.remote import RemoteFile, extract_drive_file_id, extract_onedrive_share_url

class FakeFetcher:
    def __init__(self, files=None, error=None):
        self.files = files or []
        self.error = error
    async def fetch(self, link):
        if self.error:
            raise self.error
        return self.files

@pytest.fixture(autouse=True)
def wire_fakes():
    app.state.drive_fetcher = FakeFetcher(files=[RemoteFile("plan.csv", b"line,qty\nA,1\n")])
    app.state.onedrive_fetcher = FakeFetcher(files=[RemoteFile("trims.csv", b"model,trim\nX1,base\n")])
    yield

def test_drive_link_populates_source():
    client = TestClient(app)
    response = client.post("/api/sources/drive", json={"role": "factory_plan", "link": "https://drive.google.com/file/d/abc123/view"})
    assert response.status_code == 200
    assert response.json()["source_kind"] == "drive"

def test_onedrive_folder_populates_source():
    client = TestClient(app)
    response = client.post("/api/sources/onedrive", json={"role": "trims", "link": "https://1drv.ms/u/s!xyz"})
    assert response.status_code == 200

def test_invalid_link_is_422():
    client = TestClient(app)
    response = client.post("/api/sources/drive", json={"role": "trims", "link": "not-a-link"})
    assert response.status_code == 422

def test_fetch_failure_is_502_and_keeps_previous_snapshot():
    client = TestClient(app)
    client.post("/api/sources/drive", json={"role": "factory_plan", "link": "https://drive.google.com/file/d/abc123/view"})
    before = client.get("/api/sources/status").json()["factory_plan"]["last_synced"]
    app.state.drive_fetcher = FakeFetcher(error=RuntimeError("expired"))
    response = client.post("/api/sources/drive", json={"role": "factory_plan", "link": "https://drive.google.com/file/d/abc123/view"})
    assert response.status_code == 502
    after = client.get("/api/sources/status").json()["factory_plan"]
    assert after["last_synced"] == before
    assert after["last_error"] == "expired"

def test_refresh_refetches_remote_sources():
    client = TestClient(app)
    client.post("/api/sources/drive", json={"role": "meeting", "link": "https://drive.google.com/file/d/abc123/view"})
    response = client.post("/api/sources/refresh")
    assert response.status_code == 200
    assert response.json()["meeting"]["source_kind"] == "drive"

def test_extract_drive_file_id():
    assert extract_drive_file_id("https://drive.google.com/file/d/abc123/view") == "abc123"
    assert extract_drive_file_id("https://drive.google.com/drive/folders/xyz") is None

def test_extract_onedrive_share_url():
    assert extract_onedrive_share_url("https://1drv.ms/u/s!xyz") == "https://1drv.ms/u/s!xyz"
    assert extract_onedrive_share_url("nope") is None
```

- [ ] **Step 2: Run and verify failure**

Run: `python -m pytest tests/test_sources.py -q`
Expected: FAIL on import of `app.services.remote`.

- [ ] **Step 3: Implement remote fetchers**

`extract_drive_file_id`: regex `/file/d/([A-Za-z0-9_-]+)`; folder links return `None` (documented limitation: folder support requires an API key and is out of MVP).
`extract_onedrive_share_url`: accept `https://1drv.ms/...` or `https://.*sharepoint\.com/...` URLs, return the URL, else `None`.
`DriveFetcher.fetch`: download `https://drive.google.com/uc?export=download&id={file_id}` via httpx; if `api_key` is set and the response is an HTML confirmation page, retry the same URL with `&confirm=t`. Return one `RemoteFile`.
`OneDriveFetcher.fetch`: encode the share URL as `u!{base64url}` and `GET https://graph.microsoft.com/v1.0/shares/{id}/driveItem/content` (or `/children` for folders); with `client_id/secret/tenant` first obtain a token from `https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token`. Return one `RemoteFile` per downloaded file.
`sources.py` routes: validate link with the extractors (422 if `None`), call the fetcher from `request.app.state`, parse the first successfully parsed file, store a snapshot with `source_kind` `drive`/`onedrive`; on fetch/parse failure set `last_error` on the existing snapshot (keep `last_synced` and `document`) and return 502. `refresh` re-runs fetch for every snapshot whose `source_kind != "upload"`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `python -m pytest tests/test_sources.py -q`
Expected: `7 passed`

---

### Task 5: Agent summary endpoint

**Files:**
- Create: `backend/app/services/agent.py`
- Create: `backend/app/api/agent.py`
- Modify: `backend/app/main.py` (include router)
- Test: `backend/tests/test_agent.py`

**Interfaces:**
- Consumes: `SourceStore`, `ParsedDocument`, `Role`.
- Produces: pydantic model `AgentSummary {documents_present: list[Role], missing: list[Role], highlights: list[str], totals: dict[str, int]}`; `build_summary(store: SourceStore) -> AgentSummary`; `GET /api/agent/summary`.

- [ ] **Step 1: Write the failing tests** in `backend/tests/test_agent.py`

```python
from fastapi.testclient import TestClient
from app.main import app

def test_summary_with_no_documents_lists_all_missing():
    client = TestClient(app)
    body = client.get("/api/agent/summary").json()
    assert body["documents_present"] == []
    assert set(body["missing"]) == {"factory_plan", "meeting", "trims"}
    assert body["highlights"] == []

def test_summary_with_one_document():
    client = TestClient(app)
    client.post("/api/upload", data={"role": "factory_plan"},
                files={"file": ("plan.csv", b"line,qty\nA,1\nB,2\n", "text/csv")})
    body = client.get("/api/agent/summary").json()
    assert body["documents_present"] == ["factory_plan"]
    assert "meeting" in body["missing"]
    assert any("factory_plan" in h for h in body["highlights"])
    assert body["totals"]["rows"] == 2

def test_summary_aggregates_all_documents():
    client = TestClient(app)
    client.post("/api/upload", data={"role": "factory_plan"},
                files={"file": ("plan.csv", b"line,qty\nA,1\n", "text/csv")})
    client.post("/api/upload", data={"role": "meeting"},
                files={"file": ("m.csv", b"topic\nkickoff\n", "text/csv")})
    client.post("/api/upload", data={"role": "trims"},
                files={"file": ("t.csv", b"model,trim\nX1,base\nX1,sport\n", "text/csv")})
    body = client.get("/api/agent/summary").json()
    assert len(body["documents_present"]) == 3
    assert body["missing"] == []
```

- [ ] **Step 2: Run and verify failure**

Run: `python -m pytest tests/test_agent.py -q`
Expected: FAIL (404 on `/api/agent/summary`).

- [ ] **Step 3: Implement `build_summary`**

For each role with a document: a highlight string `"{role}: {n} rows from {filename}"` where `n` is the sum of table body rows (excluding the first row per table), plus for `meeting` the count of non-empty text lines: `"{role}: {lines} text lines"`. `totals` = `{"rows": <sum>, "tables": <sum of table counts>, "text_lines": <sum of non-empty text lines>}`. Roles without a document go into `missing` in fixed order `factory_plan, meeting, trims`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `python -m pytest tests/test_agent.py -q`
Expected: `3 passed`

---

### Task 6: Optional Supabase persistence

**Files:**
- Create: `supabase/schema.sql`
- Create: `backend/app/services/persistence.py`
- Modify: `backend/app/services/store.py` (accept a repository), `backend/app/main.py` (wire from settings)
- Test: `backend/tests/test_persistence.py`

**Interfaces:**
- Produces: `Protocol SnapshotRepository` with `save(snapshot: SourceSnapshot) -> None` and `load_all() -> list[SourceSnapshot]`; `InMemoryRepository`; `SupabaseRepository(base_url: str, service_key: str, http: httpx.Client)` calling `POST {base_url}/rest/v1/source_snapshots` with `Prefer: resolution=merge-duplicates`; `build_repository(settings) -> SnapshotRepository` returning `SupabaseRepository` only when both env vars are set, else `InMemoryRepository`.

- [ ] **Step 1: Write `supabase/schema.sql`**

```sql
create extension if not exists "pgcrypto";

create table if not exists public.source_snapshots (
  id uuid primary key default gen_random_uuid(),
  role text not null unique check (role in ('factory_plan', 'meeting', 'trims')),
  source_kind text not null,
  location text not null,
  last_synced timestamptz,
  last_error text,
  document jsonb,
  updated_at timestamptz not null default now()
);

alter table public.source_snapshots enable row level security;
```

- [ ] **Step 2: Write the failing test** in `backend/tests/test_persistence.py`

```python
from app.services.persistence import InMemoryRepository, build_repository
from app.core.config import Settings
from app.services.store import SourceSnapshot

def test_in_memory_repository_round_trips():
    repo = InMemoryRepository()
    snap = SourceSnapshot(role="trims", source_kind="upload", location="t.csv",
                          last_synced=None, document=None, last_error=None)
    repo.save(snap)
    assert repo.load_all()[0].role == "trims"

def test_build_repository_without_supabase_env_stays_in_memory(monkeypatch):
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_KEY", raising=False)
    repo = build_repository(Settings(frontend_origin="http://x", max_upload_bytes=1,
                                     supabase_url=None, supabase_key=None, google_api_key=None,
                                     ms_client_id=None, ms_client_secret=None, ms_tenant_id=None,
                                     poll_interval_seconds=300))
    assert isinstance(repo, InMemoryRepository)
```

- [ ] **Step 3: Run and verify failure**

Run: `python -m pytest tests/test_persistence.py -q`
Expected: FAIL on import of `app.services.persistence`.

- [ ] **Step 4: Implement**

`persistence.py` as defined in Interfaces; `SupabaseRepository.save` serialises the snapshot with `role` as the upsert key and `document` as JSON; `load_all` does `GET {base_url}/rest/v1/source_snapshots?select=*`. `SourceStore.__init__(repository: SnapshotRepository)` loads existing snapshots and `set_snapshot` calls `repository.save`. `main.py` wires `build_repository(get_settings())` into the store; no HTTP call happens when env vars are unset.

- [ ] **Step 5: Run tests to verify they pass**

Run: `python -m pytest tests/test_persistence.py -q`
Expected: `2 passed`

---

### Task 7: Frontend scaffold

**Files:**
- Create: `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/index.html`
- Create: `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/App.test.tsx`
- Create: `frontend/src/test-setup.ts`

**Interfaces:**
- Produces: `App` React component rendering the dashboard shell and the heading "Trims Automation"; Tailwind CSS 4 loaded via `@import "tailwindcss";` in `index.css` with design tokens (`--color-surface`, `--color-accent`, radius scale) as CSS custom properties and a `.dark` class theme.

- [ ] **Step 1: Create `frontend/package.json`**

Dependencies: `react`, `react-dom`, `gsap`, `@gsap/react`, `lucide-react`. Dev: `typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@types/react`, `@types/react-dom`. Scripts: `dev: vite`, `build: tsc && vite build`, `test: vitest run`, `deploy: npm run build && wrangler pages deploy dist`.

- [ ] **Step 2: Write the failing test** in `frontend/src/App.test.tsx`

```tsx
import { render, screen } from "@testing-library/react";
import App from "./App";

test("renders dashboard heading", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: /trims automation/i })).toBeInTheDocument();
});
```

- [ ] **Step 3: Configure and run to verify failure**

`vite.config.ts`: react plugin, `@tailwindcss/vite()` plugin, `test: { environment: "jsdom", setupFiles: "./src/test-setup.ts" }`. `index.css`: `@import "tailwindcss";` plus `@theme` tokens. Run: `npm install` then `npm test`.
Expected: FAIL (`App` does not exist / no heading).

- [ ] **Step 4: Implement `App.tsx`**

Render a full-height dashboard shell: header with app name and theme toggle button, `<main>` containing a placeholder for source cards and the summary panel (grid `lg:grid-cols-3` for cards). Heading is an `<h1>Trims Automation</h1>`. Theme toggle switches the `.dark` class on `document.documentElement` (default dark), with icons from lucide-react using `currentColor`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: `1 passed`

---

### Task 8: Frontend API client and shared types

**Files:**
- Create: `frontend/src/lib/types.ts`, `frontend/src/lib/api.ts`
- Test: `frontend/src/lib/api.test.ts`

**Interfaces:**
- Produces: `type Role = "factory_plan" | "meeting" | "trims"`; `interface SourceStatus { role: Role; source_kind: "upload" | "drive" | "onedrive" | null; location: string | null; last_synced: string | null; has_document: boolean; last_error: string | null }`; `interface AgentSummary { documents_present: Role[]; missing: Role[]; highlights: string[]; totals: Record<string, number> }`; `uploadFile(role: Role, file: File): Promise<SourceStatus>`; `setDriveLink(role: Role, link: string): Promise<SourceStatus>`; `setOneDriveLink(role: Role, link: string): Promise<SourceStatus>`; `getStatuses(): Promise<Record<Role, SourceStatus>>`; `refreshSources(): Promise<Record<Role, SourceStatus>>`; `getSummary(): Promise<AgentSummary>`.

- [ ] **Step 1: Write the failing tests** in `frontend/src/lib/api.test.ts`

```ts
import { uploadFile, getSummary } from "./api";

const status = { role: "trims", source_kind: "upload", location: "t.csv",
  last_synced: null, has_document: true, last_error: null };

test("uploadFile posts multipart with role", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => status });
  vi.stubGlobal("fetch", fetchMock);
  const file = new File(["a,b"], "t.csv", { type: "text/csv" });
  const result = await uploadFile("trims", file);
  const [url, init] = fetchMock.mock.calls[0];
  expect(String(url)).toContain("/api/upload");
  expect(init.method).toBe("POST");
  expect((init.body as FormData).get("role")).toBe("trims");
  expect(result.has_document).toBe(true);
});

test("getSummary parses json", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true,
    json: async () => ({ documents_present: [], missing: ["trims"], highlights: [], totals: {} }) }));
  const summary = await getSummary();
  expect(summary.missing).toEqual(["trims"]);
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- api`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `api.ts`**

`const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000"`. A shared `request<T>(path: string, init?: RequestInit): Promise<T>` that throws `new Error(await response.text())` when `!response.ok`. `uploadFile` builds `FormData` with `role` and `file`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- api`
Expected: `2 passed`

---

### Task 9: Source cards with Upload / Drive / OneDrive tabs

**Files:**
- Create: `frontend/src/components/SourceCard.tsx`, `frontend/src/components/StatusChip.tsx`, `frontend/src/components/tabs/UploadTab.tsx`, `frontend/src/components/tabs/DriveTab.tsx`, `frontend/src/components/tabs/OneDriveTab.tsx`
- Test: `frontend/src/components/SourceCard.test.tsx`

**Interfaces:**
- Consumes: `uploadFile`, `setDriveLink`, `setOneDriveLink`, `SourceStatus`, `Role`.
- Produces: `SourceCard({ role, title, status, onStatus }: { role: Role; title: string; status?: SourceStatus; onStatus: (s: SourceStatus) => void })`; `StatusChip({ status }: { status?: SourceStatus })` showing `Connected` (has_document, fresh), `Stale` (last_error or has_document with `last_error`), `Empty`; tab components `UploadTab({ role, onStatus })`, `DriveTab({ role, onStatus })`, `OneDriveTab({ role, onStatus })`.

- [ ] **Step 1: Write the failing tests** in `frontend/src/components/SourceCard.test.tsx`

```tsx
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SourceCard from "./SourceCard";

test("switching tabs shows the drive input", async () => {
  render(<SourceCard role="trims" title="Trims File" onStatus={() => {}} />);
  fireEvent.click(screen.getByRole("tab", { name: /drive/i }));
  expect(await screen.findByPlaceholderText(/drive link/i)).toBeInTheDocument();
});

test("drive link submits and reports status", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true,
    json: async () => ({ role: "trims", source_kind: "drive", location: "x",
      last_synced: "2026-01-01T00:00:00Z", has_document: true, last_error: null }) }));
  const onStatus = vi.fn();
  render(<SourceCard role="trims" title="Trims File" onStatus={onStatus} />);
  fireEvent.click(screen.getByRole("tab", { name: /drive/i }));
  fireEvent.change(screen.getByPlaceholderText(/drive link/i),
    { target: { value: "https://drive.google.com/file/d/abc123/view" } });
  fireEvent.click(screen.getByRole("button", { name: /fetch/i }));
  await waitFor(() => expect(onStatus).toHaveBeenCalled());
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- SourceCard`
Expected: FAIL (component missing).

- [ ] **Step 3: Implement the card**

Tab bar with three buttons (`role="tab"`, accessible names Upload / Drive / OneDrive); the active-tab underline is animated with GSAP (`gsap.to(underline, { x: targetX, width: targetWidth, duration: 0.3, ease: "power3.out" })` inside a `useGSAP` hook, measured from the active button's `offsetLeft`/`offsetWidth`). Panel swaps animate with GSAP: on tab change, `gsap.fromTo(panel, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" })`; respect `prefers-reduced-motion` by skipping the tween when `window.matchMedia("(prefers-reduced-motion: reduce)").matches`. `UploadTab`: drag-and-drop zone + hidden file input, shows filename and an uploading spinner (lucide `Loader2` with `animate-spin`); `DriveTab`/`OneDriveTab`: text input (placeholder "Drive link…" / "OneDrive folder link…"), Fetch button, per-tab error text in red on failure. Card surface uses concentric radii (inner radius + padding = outer radius), a layered `box-shadow` for elevation with `border: 1px solid transparent`, and hover styles only via Tailwind `hover:`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- SourceCard`
Expected: `2 passed`

---

### Task 10: Agent summary panel and dashboard wiring

**Files:**
- Create: `frontend/src/components/AgentSummary.tsx`, `frontend/src/pages/Dashboard.tsx`
- Modify: `frontend/src/App.tsx` (render `Dashboard`)
- Test: `frontend/src/components/AgentSummary.test.tsx`

**Interfaces:**
- Consumes: `getStatuses`, `refreshSources`, `getSummary`, `AgentSummary` type (rename import as `AgentSummaryData` in `AgentSummary.tsx`), `SourceCard`.
- Produces: `AgentSummary({ summary, loading, onRefresh }: { summary: AgentSummaryData | null; loading: boolean; onRefresh: () => void })`; `Dashboard` fetching statuses on mount and summary after every successful source update or refresh.

- [ ] **Step 1: Write the failing test** in `frontend/src/components/AgentSummary.test.tsx`

```tsx
import { render, screen } from "@testing-library/react";
import AgentSummary from "./AgentSummary";

test("lists missing roles", () => {
  render(<AgentSummary loading={false} onRefresh={() => {}}
    summary={{ documents_present: ["trims"], missing: ["factory_plan", "meeting"], highlights: [], totals: {} }} />);
  expect(screen.getByText(/factory_plan/)).toBeInTheDocument();
  expect(screen.getByText(/meeting/)).toBeInTheDocument();
});

test("shows empty state without summary", () => {
  render(<AgentSummary loading={false} onRefresh={() => {}} summary={null} />);
  expect(screen.getByText(/no summary yet/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm test -- AgentSummary`
Expected: FAIL (component missing).

- [ ] **Step 3: Implement**

`AgentSummary.tsx`: a panel with header "Agent Summary", Refresh button (lucide `RefreshCw`, spins while `loading`), present roles as accent chips, missing roles as muted chips, each highlight as a list item with a staggered GSAP entrance (`gsap.fromTo(items, { opacity: 0, y: 12 }, { opacity: 1, y: 0, stagger: 0.06, ease: "power2.out" })` in `useGSAP`, skipped under `prefers-reduced-motion`), and totals rendered as animated count-up numbers (a small `useCountUp` hook with `requestAnimationFrame`, respecting `prefers-reduced-motion` via `window.matchMedia`). `Dashboard.tsx`: state `statuses: Record<Role, SourceStatus>`, `summary`, `loading`; `refreshAll()` calls `refreshSources()` then `getSummary()`; renders three `SourceCard`s (Factory Plan, Meeting File, Trims File) and the `AgentSummary` panel; errors surface in a dismissible inline banner.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test`
Expected: all suites pass (`5 passed` or more)

---

### Task 11: Deployment configuration and docs

**Files:**
- Create: `backend/render.yaml`
- Create: `frontend/wrangler.toml`
- Create: `.env.example`
- Create: `README.md`

**Interfaces:**
- Produces: Render blueprint for the FastAPI service; Cloudflare Pages project config for the frontend; documented env vars.

- [ ] **Step 1: Write `backend/render.yaml`**

```yaml
services:
  - type: web
    name: trims-automation-api
    runtime: python
    plan: free
    rootDir: backend
    buildCommand: pip install -r requirements.txt
    startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT
    envVars:
      - key: FRONTEND_ORIGIN
        sync: false
      - key: SUPABASE_URL
        sync: false
      - key: SUPABASE_KEY
        sync: false
```

- [ ] **Step 2: Write `frontend/wrangler.toml`**

```toml
name = "trims-automation-frontend"
pages_build_output_dir = "./dist"
compatibility_date = "2026-01-01"
```

- [ ] **Step 3: Write `.env.example`**

```
# backend
FRONTEND_ORIGIN=http://localhost:5173
SUPABASE_URL=
SUPABASE_KEY=
GOOGLE_API_KEY=
MS_CLIENT_ID=
MS_CLIENT_SECRET=
MS_TENANT_ID=
POLL_INTERVAL_SECONDS=300
# frontend
VITE_API_URL=http://localhost:8000
```

- [ ] **Step 4: Write `README.md`**

Sections: overview, repo layout, backend setup (`python -m venv .venv`, `pip install -r requirements.txt`, `uvicorn app.main:app --reload`, `pytest`), frontend setup (`npm install`, `npm run dev`, `npm test`), deployment (Render blueprint from `backend/render.yaml`; Cloudflare `npm run deploy` after `wrangler login`; set `VITE_API_URL` to the Render URL), optional Supabase (`run supabase/schema.sql`, set env vars).

- [ ] **Step 5: Verify**

Run: `python -m pytest -q` in `backend/` and `npm run build` in `frontend/`.
Expected: all backend tests pass; frontend builds without TypeScript errors.

---

## Self-Review Notes

- Spec coverage: layout (Tasks 1, 7, 11), API routes (Tasks 1-5), optional Supabase (Task 6), deployment (Task 11), testing (every task).
- Review Focus items are pinned: lying extension (Task 2), empty spreadsheet (Task 2), failed remote refresh (Task 4), summary with missing docs (Task 5), oversized upload (Task 3).
- Type consistency: `Role`, `SourceStatus`, `SourceSnapshot`, `AgentSummary`, `RemoteFile`, `RemoteFetcher` are defined once and consumed by name in later tasks.
