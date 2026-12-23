from datetime import datetime, timezone

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.core.config import get_settings
from app.services.parsers import ParseError, Role, UnsupportedFileError, parse_document
from app.services.store import SourceSnapshot, SourceStatus, store

router = APIRouter()

_CHUNK_SIZE = 1024 * 1024


@router.get("/api/sources/status")
def sources_status() -> dict[Role, SourceStatus]:
    return store.statuses()


@router.post("/api/upload")
def upload_source(role: Role = Form(...), file: UploadFile = File(...)) -> SourceStatus:
    settings = get_settings()
    buffer = bytearray()
    while chunk := file.file.read(_CHUNK_SIZE):
        buffer.extend(chunk)
        if len(buffer) > settings.max_upload_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"{file.filename}: file exceeds {settings.max_upload_bytes} bytes",
            )
    try:
        parsed = parse_document(role, file.filename or "", bytes(buffer))
    except (UnsupportedFileError, ParseError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    store.set_snapshot(
        SourceSnapshot(
            role=role,
            source_kind="upload",
            location=file.filename or "",
            last_synced=datetime.now(timezone.utc),
            document=parsed,
            last_error=None,
        )
    )
    return store.statuses()[role]
