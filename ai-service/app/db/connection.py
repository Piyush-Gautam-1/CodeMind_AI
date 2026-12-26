import logging
import time
from contextlib import contextmanager
from typing import Iterator

import psycopg
from pgvector.psycopg import register_vector
from psycopg_pool import ConnectionPool

from app.core.config import settings

logger = logging.getLogger("codemind.ai.db")


def _configure_connection(conn: psycopg.Connection) -> None:
    """Register pgvector type adapters on each pooled PostgreSQL connection."""
    register_vector(conn)


class DatabaseManager:
    """Manages the PostgreSQL connection pool and transient retry logic."""

    def __init__(
        self,
        database_url: str | None = None,
        min_size: int | None = None,
        max_size: int | None = None,
        connect_timeout: int | None = None,
    ) -> None:
        self.database_url = (
            database_url if database_url is not None else settings.database_url
        ).strip()
        self.min_size = min_size if min_size is not None else settings.db_pool_min_size
        self.max_size = max_size if max_size is not None else settings.db_pool_max_size
        self.connect_timeout = (
            connect_timeout
            if connect_timeout is not None
            else settings.db_connect_timeout
        )
        self._pool: ConnectionPool | None = None

    @property
    def is_configured(self) -> bool:
        return bool(self.database_url)

    def get_pool(self) -> ConnectionPool:
        if not self.is_configured:
            raise RuntimeError(
                "DATABASE_URL is not configured. Set DATABASE_URL to your Neon PostgreSQL connection string."
            )
        if self._pool is None:
            self._pool = ConnectionPool(
                conninfo=self.database_url,
                min_size=self.min_size,
                max_size=self.max_size,
                kwargs={"connect_timeout": self.connect_timeout},
                configure=_configure_connection,
                open=True,
            )
        return self._pool

    @contextmanager
    def connection(self, retries: int = 2, backoff_sec: float = 0.4) -> Iterator[psycopg.Connection]:
        """Yield a pooled connection with retry on transient OperationalError."""
        last_error: Exception | None = None
        for attempt in range(retries + 1):
            try:
                pool = self.get_pool()
                with pool.connection() as conn:
                    yield conn
                    return
            except (psycopg.OperationalError, psycopg.InterfaceError) as exc:
                last_error = exc
                logger.warning(
                    "Transient PostgreSQL connection error (attempt %d/%d): %s",
                    attempt + 1,
                    retries + 1,
                    exc,
                )
                if attempt < retries:
                    time.sleep(backoff_sec * (attempt + 1))
        assert last_error is not None
        raise last_error

    def health_check(self) -> dict[str, str | bool]:
        if not self.is_configured:
            return {"status": "unconfigured", "pgvector": False}
        try:
            with self.connection(retries=1) as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1;")
                    cur.execute(
                        "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector');"
                    )
                    has_vector = bool(cur.fetchone()[0])
            return {"status": "ok", "pgvector": has_vector}
        except Exception as exc:
            logger.error("PostgreSQL health check failed: %s", exc)
            return {"status": "error", "pgvector": False, "detail": str(exc)}

    def close(self) -> None:
        if self._pool is not None:
            self._pool.close()
            self._pool = None


_db_manager: DatabaseManager | None = None


def get_db_manager() -> DatabaseManager:
    global _db_manager
    if _db_manager is None:
        _db_manager = DatabaseManager()
    return _db_manager


def reset_db_manager() -> None:
    global _db_manager
    if _db_manager is not None:
        _db_manager.close()
        _db_manager = None
