from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from threading import Lock
from typing import TYPE_CHECKING, Literal

from pydantic import BaseModel

if TYPE_CHECKING:
    from app.services.engine_service import TrimsEngineService
    from app.services.persistence import SnapshotRepository

SourceKind = Literal["upload", "drive", "onedrive"]

Role = Literal["meeting", "bom", "master", "plan"]

ALL_ROLES: tuple[Role, ...] = ("meeting", "bom", "master", "plan")

ALLOWED_EXTENSIONS: dict[Role, tuple[str, ...]] = {
    "meeting": (".xlsx",),
    "bom": (".xlsb",),
    "master": (".xlsb",),
    "plan": (".xlsb",),
}


@dataclass
class SourceSnapshot:
    role: Role
    source_kind: SourceKind
    location: str
    last_synced: datetime | None
    data: bytes | None
    last_error: str | None


class SourceStatus(BaseModel):
    role: Role
    source_kind: SourceKind | None
    location: str | None
    last_synced: datetime | None
    has_document: bool
    last_error: str | None


class SessionRegistry:
    def __init__(self, repository: SnapshotRepository | None = None) -> None:
        self.repository = repository
        self.lock = Lock()
        self.stores: dict[str, SourceStore] = {}
        self.engines: dict[str, TrimsEngineService] = {}


class SourceStore:
    sessions = SessionRegistry()

    @classmethod
    def configure(cls, repository: SnapshotRepository) -> SessionRegistry:
        sessions = SessionRegistry(repository)
        cls.sessions = sessions
        return sessions

    @classmethod
    def for_user(cls, user_id: str, sessions: SessionRegistry | None = None) -> SourceStore:
        sessions = sessions or cls.sessions
        with sessions.lock:
            if user_id not in sessions.stores:
                sessions.stores[user_id] = cls(user_id, sessions.repository)
            return sessions.stores[user_id]

    def __init__(self, user_id: str, repository: SnapshotRepository | None = None) -> None:
        self._user_id = user_id
        self._repository = repository
        try:
            snapshots = repository.load_all(user_id) if repository is not None else []
        except Exception as exc:
            print(f"Warning: could not load snapshots from repository: {exc}")
            snapshots = []
        self._snapshots = {snapshot.role: snapshot for snapshot in snapshots}

    def set_snapshot(self, snapshot: SourceSnapshot) -> None:
        self._snapshots[snapshot.role] = snapshot
        if self._repository is not None:
            self._repository.save(self._user_id, snapshot)

    def get(self, role: Role) -> SourceSnapshot | None:
        return self._snapshots.get(role)

    def statuses(self) -> dict[Role, SourceStatus]:
        result: dict[Role, SourceStatus] = {}
        for role in ALL_ROLES:
            snapshot = self._snapshots.get(role)
            if snapshot is None:
                result[role] = SourceStatus(
                    role=role,
                    source_kind=None,
                    location=None,
                    last_synced=None,
                    has_document=False,
                    last_error=None,
                )
                continue
            result[role] = SourceStatus(
                role=role,
                source_kind=snapshot.source_kind,
                location=snapshot.location,
                last_synced=snapshot.last_synced,
                has_document=snapshot.data is not None,
                last_error=snapshot.last_error,
            )
        return result

    def clear(self) -> None:
        self._snapshots.clear()
