from dataclasses import replace
from datetime import datetime, timezone
from typing import Callable

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from app.services.parsers import ParsedDocument, ParseError, Role, UnsupportedFileError, parse_document
from app.services.remote import (
    RemoteFetcher,
    RemoteFile,
    extract_drive_file_id,
    extract_onedrive_share_url,
)
from app.services.store import ALL_ROLES, SourceKind, SourceSnapshot, SourceStatus, store

router = APIRouter()

LinkValidator = Callable[[str], str | None]

_VALIDATORS: dict[str, LinkValidator] = {
    "drive": extract_drive_file_id,
    "onedrive": extract_onedrive_share_url,
}


class SourceLink(BaseModel):
    role: Role
    link: str


def _parse_first(role: Role, files: list[RemoteFile]) -> ParsedDocument | None:
    for file in files:
        try:
            return parse_document(role, file.name, file.data)
        except (UnsupportedFileError, ParseError):
            continue
    return None


def _record_error(role: Role, source_kind: SourceKind, link: str, exc: Exception) -> None:
    snapshot = store.get(role)
    if snapshot is None:
        store.set_snapshot(
            SourceSnapshot(
                role=role,
                source_kind=source_kind,
                location=link,
                last_synced=None,
                document=None,
                last_error=str(exc),
            )
        )
        return
    store.set_snapshot(replace(snapshot, last_error=str(exc)))


async def _sync_source(
    role: Role,
    link: str,
    source_kind: SourceKind,
    fetcher: RemoteFetcher,
) -> SourceStatus:
    validator = _VALIDATORS[source_kind]
    if validator(link) is None:
        raise HTTPException(status_code=422, detail=f"{link}: unsupported link")
    try:
        files = await fetcher.fetch(link)
        parsed = _parse_first(role, files)
        if parsed is None:
            raise ParseError(f"{link}: no supported file found")
    except Exception as exc:
        _record_error(role, source_kind, link, exc)
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    store.set_snapshot(
        SourceSnapshot(
            role=role,
            source_kind=source_kind,
            location=link,
            last_synced=datetime.now(timezone.utc),
            document=parsed,
            last_error=None,
        )
    )
    return store.statuses()[role]


@router.post("/api/sources/drive")
async def connect_drive(request: Request, body: SourceLink) -> SourceStatus:
    return await _sync_source(body.role, body.link, "drive", request.app.state.drive_fetcher)


@router.post("/api/sources/onedrive")
async def connect_onedrive(request: Request, body: SourceLink) -> SourceStatus:
    return await _sync_source(body.role, body.link, "onedrive", request.app.state.onedrive_fetcher)


@router.post("/api/sources/refresh")
async def refresh_sources(request: Request) -> dict[Role, SourceStatus]:
    for role in ALL_ROLES:
        snapshot = store.get(role)
        if snapshot is None or snapshot.source_kind == "upload":
            continue
        fetcher = (
            request.app.state.drive_fetcher
            if snapshot.source_kind == "drive"
            else request.app.state.onedrive_fetcher
        )
        try:
            await _sync_source(role, snapshot.location, snapshot.source_kind, fetcher)
        except HTTPException:
            continue
    return store.statuses()
