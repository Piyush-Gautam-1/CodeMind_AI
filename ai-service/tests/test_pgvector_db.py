import os
from contextlib import contextmanager
from unittest.mock import MagicMock
import psycopg
import pytest

from app.db.connection import DatabaseManager
from app.db.repository_store import PgVectorStore
from app.db.schema import SCHEMA_STATEMENTS, init_database
from app.ingestion.chunker import chunk_source_file


class _FakeCursor:
    def __init__(self, rows=None):
        self.executed: list[tuple[str, object]] = []
        self.many_executed: list[tuple[str, list]] = []
        self._rows = rows or []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, sql, params=None):
        self.executed.append((sql, params))

    def executemany(self, sql, seq_of_params):
        self.many_executed.append((sql, list(seq_of_params)))

    def fetchall(self):
        return self._rows

    def fetchone(self):
        return self._rows[0] if self._rows else (1,)


class _FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    @contextmanager
    def transaction(self):
        yield

    def cursor(self):
        return self._cursor


class _FakeDbManager:
    def __init__(self, cursor):
        self.is_configured = True
        self._cursor = cursor

    @contextmanager
    def connection(self, retries=2):
        yield _FakeConnection(self._cursor)


def test_schema_statements_are_idempotent_and_include_pgvector_hnsw():
    joined = "\n".join(SCHEMA_STATEMENTS)
    assert "CREATE EXTENSION IF NOT EXISTS vector" in joined
    assert "CREATE TABLE IF NOT EXISTS code_chunks" in joined
    assert "VECTOR(384)" in joined
    assert "UNIQUE (repository_id, file_path, chunk_index)" in joined
    assert "vector_cosine_ops" in joined

    cur = _FakeCursor()
    init_database(_FakeDbManager(cur))
    assert len(cur.executed) == len(SCHEMA_STATEMENTS)


def test_pgvector_store_batch_upsert_validates_dimensions_and_uses_on_conflict():
    cur = _FakeCursor()
    store = PgVectorStore(db_manager=_FakeDbManager(cur))
    chunks = chunk_source_file(
        repository_id="repo_pg_1",
        file_path="app/main.py",
        language="python",
        source_code="def hello():\n    return 'world'\n",
        commit_sha="sha1",
    )

    with pytest.raises(ValueError, match="384-dimensional"):
        store.upsert_chunks(chunks, [[0.1] * 10 for _ in chunks])

    inserted = store.upsert_chunks(chunks, [[0.1] * 384 for _ in chunks])
    assert inserted == len(chunks)
    assert len(cur.many_executed) == 1
    sql, rows = cur.many_executed[0]
    assert "ON CONFLICT (repository_id, file_path, chunk_index) DO UPDATE" in sql
    assert len(rows) == len(chunks)


def test_pgvector_store_semantic_search_uses_cosine_distance_and_repo_filter():
    fake_rows = [
        (
            "00000000-0000-0000-0000-000000000001",
            "repo_pg_1",
            "auth/login.py",
            "python",
            "login_user",
            0,
            1,
            5,
            "def login_user(): pass",
            0.91,
        )
    ]
    cur = _FakeCursor(rows=fake_rows)
    store = PgVectorStore(db_manager=_FakeDbManager(cur))

    hits = store.semantic_search("repo_pg_1", [0.2] * 384, limit=5, language="python")
    assert len(hits) == 1
    assert hits[0]["file_path"] == "auth/login.py"
    assert hits[0]["vector_score"] == 0.91

    search_sql, params = cur.executed[-1]
    assert "1 - (embedding <=> %s) AS vector_score" in search_sql
    assert "WHERE repository_id = %s AND language = %s" in search_sql
    assert "ORDER BY embedding <=> %s ASC" in search_sql
    assert params[1] == "repo_pg_1"
    assert params[2] == "python"


def test_pgvector_store_delete_file_and_repo_chunks():
    cur = _FakeCursor()
    store = PgVectorStore(db_manager=_FakeDbManager(cur))

    store.delete_file_chunks("repo_pg_1", "old.py")
    sql, params = cur.executed[-1]
    assert "DELETE FROM code_chunks WHERE repository_id = %s AND file_path = %s" in sql
    assert params == ("repo_pg_1", "old.py")

    store.delete_repository_chunks("repo_pg_1")
    assert any("DELETE FROM code_chunks WHERE repository_id = %s" in s for s, _ in cur.executed)
    assert any("DELETE FROM repositories WHERE id = %s" in s for s, _ in cur.executed)


def test_database_manager_retries_transient_operational_error():
    db = DatabaseManager(database_url="postgresql://user:pass@localhost/db")
    mock_pool = MagicMock()
    attempts = {"count": 0}

    @contextmanager
    def flaky_conn():
        attempts["count"] += 1
        if attempts["count"] == 1:
            raise psycopg.OperationalError("transient network blip")
        yield "ok_conn"

    mock_pool.connection = flaky_conn
    db._pool = mock_pool

    with db.connection(retries=1, backoff_sec=0.0) as conn:
        assert conn == "ok_conn"
    assert attempts["count"] == 2


def test_database_manager_unconfigured_health_check():
    db = DatabaseManager(database_url="")
    assert db.health_check() == {"status": "unconfigured", "pgvector": False}


@pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL"),
    reason="TEST_DATABASE_URL not set; skipping live Neon PostgreSQL integration test.",
)
def test_live_neon_pgvector_roundtrip():
    db = DatabaseManager(database_url=os.environ["TEST_DATABASE_URL"])
    try:
        health = db.health_check()
        assert health["status"] == "ok"
        assert health["pgvector"] is True

        init_database(db)
        store = PgVectorStore(db_manager=db)
        repo_id = "test_live_neon_repo"
        chunks = chunk_source_file(
            repository_id=repo_id,
            file_path="live_test.py",
            language="python",
            source_code="def live_fn():\n    return 42\n",
            commit_sha="live1",
        )
        store.upsert_chunks(chunks, [[0.5] * 384 for _ in chunks])
        hits = store.semantic_search(repo_id, [0.5] * 384, limit=3)
        assert len(hits) >= 1
        assert hits[0]["file_path"] == "live_test.py"
        store.delete_repository_chunks(repo_id)
    finally:
        db.close()
