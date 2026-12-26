from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.security import verify_service_key
from app.db.connection import get_db_manager
from app.db.schema import init_database
from app.api.routes.indexing import router as indexing_router
from app.api.routes.chat import router as chat_router
from app.api.routes.architecture import router as architecture_router
from app.api.routes.issue_analysis import router as issue_analysis_router
from app.api.routes.documentation import router as documentation_router
from app.api.routes.code_review import router as code_review_router
from app.api.routes.evaluation import router as evaluation_router
from app.utils.logging import configure_logging

logger = configure_logging()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db = get_db_manager()
    if db.is_configured:
        try:
            init_database(db)
        except Exception as exc:
            logger.error("Failed to initialize database on startup: %s", exc)
    yield
    db.close()


app = FastAPI(
    title="CodeMind AI Service",
    version="1.0.0",
    description="Repository indexing, RAG retrieval, and LangGraph agent service.",
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.allowed_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health_check() -> dict:
    db_health = get_db_manager().health_check()
    return {
        "status": "ok",
        "service": "codemind-ai-service",
        "env": settings.app_env,
        "database": db_health,
    }


@app.get("/internal/verify", dependencies=[Depends(verify_service_key)])
async def verify_internal_auth() -> dict[str, bool]:
    return {"authenticated": True}


app.include_router(indexing_router)
app.include_router(chat_router)
app.include_router(architecture_router)
app.include_router(issue_analysis_router)
app.include_router(documentation_router)
app.include_router(code_review_router)
app.include_router(evaluation_router)
