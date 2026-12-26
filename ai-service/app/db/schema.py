import logging
from app.core.config import settings
from app.db.connection import DatabaseManager, get_db_manager

logger = logging.getLogger("codemind.ai.schema")

SCHEMA_STATEMENTS = [
    "CREATE EXTENSION IF NOT EXISTS vector;",
    """
    CREATE TABLE IF NOT EXISTS repositories (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL DEFAULT '',
        default_branch TEXT NOT NULL DEFAULT 'main',
        last_indexed_commit TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    """,
    f"""
    CREATE TABLE IF NOT EXISTS code_chunks (
        id UUID PRIMARY KEY,
        repository_id TEXT NOT NULL,
        file_path TEXT NOT NULL,
        symbol_name TEXT NOT NULL DEFAULT '',
        chunk_index INTEGER NOT NULL,
        commit_sha TEXT NOT NULL DEFAULT '',
        start_line INTEGER NOT NULL DEFAULT 1,
        end_line INTEGER NOT NULL DEFAULT 1,
        language TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL,
        embedding VECTOR({settings.embedding_dim}) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_code_chunks_repo_file_idx UNIQUE (repository_id, file_path, chunk_index)
    );
    """,
    "CREATE INDEX IF NOT EXISTS idx_code_chunks_repository_id ON code_chunks (repository_id);",
    "CREATE INDEX IF NOT EXISTS idx_code_chunks_repo_file ON code_chunks (repository_id, file_path);",
    "CREATE INDEX IF NOT EXISTS idx_code_chunks_repo_lang ON code_chunks (repository_id, language);",
    """
    CREATE INDEX IF NOT EXISTS idx_code_chunks_embedding_hnsw
    ON code_chunks
    USING hnsw (embedding vector_cosine_ops);
    """,
]


def init_database(db_manager: DatabaseManager | None = None) -> None:
    """Idempotently initialize pgvector extension, tables, and indexes."""
    manager = db_manager or get_db_manager()
    if not manager.is_configured:
        logger.warning("Skipping database initialization: DATABASE_URL is not set.")
        return

    with manager.connection() as conn:
        with conn.transaction():
            with conn.cursor() as cur:
                for stmt in SCHEMA_STATEMENTS:
                    cur.execute(stmt)
    logger.info("PostgreSQL + pgvector schema initialized successfully.")
