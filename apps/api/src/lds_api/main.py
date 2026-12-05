"""Point d'entrée de l'API LDS Connect."""

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from lds_api.api.v1 import (
    auth,
    dashboard,
    fixtures,
    licences,
    live,
    media,
    news,
    public,
    registry,
    seasons,
    sheets,
    talents,
    ticketing,
    users,
    votes,
)
from lds_api.core.config import enforce_production_settings, get_settings
from lds_api.core.errors import install_handlers

API_PREFIX = "/api/v1"


def create_app() -> FastAPI:
    settings = get_settings()
    enforce_production_settings(settings)
    docs = settings.api_docs_public
    if docs is None:
        docs = settings.environment != "production"
    app = FastAPI(
        title="LDS Connect API",
        description="API de la plateforme numérique de la Ligue de la Souveraineté",
        version="0.1.0",
        docs_url=f"{API_PREFIX}/docs" if docs else None,
        redoc_url=None,
        openapi_url=f"{API_PREFIX}/openapi.json" if docs else None,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    install_handlers(app)

    v1 = APIRouter(prefix=API_PREFIX)
    modules = (
        auth,
        public,
        registry,
        licences,
        fixtures,
        sheets,
        live,
        users,
        votes,
        ticketing,
        talents,
        media,
        seasons,
        dashboard,
        news,
    )
    for module in modules:
        v1.include_router(module.router)
    app.include_router(v1)

    # GET (documenté) et HEAD (sondes de supervision, répartiteurs de charge, wait-on)
    @app.get(f"{API_PREFIX}/health", tags=["système"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.head(f"{API_PREFIX}/health", include_in_schema=False)
    def health_head() -> None:
        return None

    return app


app = create_app()
