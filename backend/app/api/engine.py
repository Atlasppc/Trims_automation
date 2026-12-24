import shutil
import tempfile
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from starlette.background import BackgroundTask
from starlette.responses import FileResponse

from app.engine.refresh import save, view
from app.services.engine_service import TrimsEngineService
from app.services.store import store

router = APIRouter()

engine_service = TrimsEngineService(store)


@router.post("/api/trims/refresh")
async def refresh_trims() -> dict[str, str]:
    return {"job_id": engine_service.submit_refresh()}


@router.get("/api/trims/status")
def trims_status() -> dict[str, Any]:
    return engine_service.status()


@router.get("/api/trims/summary")
def trims_summary(week: int = 0) -> dict[str, Any]:
    data = engine_service.get_data()
    if data is None:
        raise HTTPException(status_code=404, detail="no data")
    for entry in data.get("summary") or []:
        if entry.get("week") == week:
            return entry
    raise HTTPException(status_code=404, detail=f"no summary for week {week}")


@router.get("/api/trims/rows")
def trims_rows(week: int = 0, mode: str = "departments", location: str | None = None) -> dict[str, Any]:
    data = engine_service.get_data()
    if data is None:
        raise HTTPException(status_code=404, detail="no data")
    rows = list(view(data, mode, week=week, location=location))
    return {"mode": mode, "week": week, "location": location, "rows": rows}


@router.get("/api/trims/detail/{row_id}")
def trims_detail(row_id: str, sheet: str | None = None, source_row: int | None = None) -> dict[str, Any]:
    data = engine_service.get_data()
    if data is None:
        raise HTTPException(status_code=404, detail="no data")
    for row in data.get("rows") or []:
        if str(row.get("id")) != row_id:
            continue
        if sheet is not None and row.get("sheet") != sheet:
            continue
        if source_row is not None and row.get("source_row") != source_row:
            continue
        return row
    raise HTTPException(status_code=404, detail=f"row {row_id} not found")


@router.get("/api/trims/export")
def trims_export() -> FileResponse:
    data = engine_service.get_data()
    if data is None:
        raise HTTPException(status_code=404, detail="no data")
    tmp_dir = tempfile.mkdtemp()
    path = Path(tmp_dir) / "result.zip"
    save(data, path)

    def cleanup() -> None:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    return FileResponse(
        path,
        media_type="application/zip",
        filename="trims_result.zip",
        background=BackgroundTask(cleanup),
    )
