from pydantic import BaseModel

from app.services.parsers import Role
from app.services.store import ALL_ROLES, SourceStore


class AgentSummary(BaseModel):
    documents_present: list[Role]
    missing: list[Role]
    highlights: list[str]
    totals: dict[str, int]


def build_summary(store: SourceStore) -> AgentSummary:
    documents_present: list[Role] = []
    missing: list[Role] = []
    highlights: list[str] = []
    totals = {"rows": 0, "tables": 0, "text_lines": 0}
    for role in ALL_ROLES:
        snapshot = store.get(role)
        document = snapshot.document if snapshot is not None else None
        if document is None:
            missing.append(role)
            continue
        documents_present.append(role)
        rows = sum(max(len(table) - 1, 0) for table in document.tables)
        text_lines = sum(1 for line in document.text.splitlines() if line.strip())
        totals["rows"] += rows
        totals["tables"] += len(document.tables)
        totals["text_lines"] += text_lines
        highlights.append(f"{role}: {rows} rows from {document.filename}")
        if role == "meeting":
            highlights.append(f"{role}: {text_lines} text lines")
    return AgentSummary(
        documents_present=documents_present,
        missing=missing,
        highlights=highlights,
        totals=totals,
    )
