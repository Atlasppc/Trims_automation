import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.agent import router as agent_router
from app.api.engine import router as engine_router
from app.api.sources import router as sources_router
from app.api.upload import router as upload_router
from app.core.config import get_settings
from app.services.persistence import build_repository
from app.services.remote import DriveFetcher, OneDriveFetcher
from app.services.store import store


def create_app() -> FastAPI:
    settings = get_settings()
    store.configure(build_repository(settings))
    application = FastAPI(title="Trims Automation API")
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    application.include_router(upload_router)
    application.include_router(sources_router)
    application.include_router(agent_router)
    application.include_router(engine_router)
    application.state.drive_fetcher = DriveFetcher(
        httpx.AsyncClient(), settings.google_api_key, settings.max_upload_bytes
    )
    application.state.onedrive_fetcher = OneDriveFetcher(
        httpx.AsyncClient(),
        settings.ms_client_id,
        settings.ms_client_secret,
        settings.ms_tenant_id,
        settings.max_upload_bytes,
    )

    @application.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application


app = create_app()
