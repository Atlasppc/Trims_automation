from fastapi import APIRouter

from app.services.agent import AgentSummary, build_summary
from app.services.store import store

router = APIRouter()


@router.get("/api/agent/summary")
def agent_summary() -> AgentSummary:
    return build_summary(store)
