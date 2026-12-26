from functools import lru_cache
import logging
import math
from typing import Protocol

from pgvector.psycopg import Vector

from app.core.config import settings
from app.db.connection import DatabaseManager, get_db_manager
from app.db.schema import init_database
from app.ingestion.chunker import CodeChunk

logger = logging.getLogger("codemind.ai.store")


class VectorStore(Protocol):
    def ensure_collection(self) -> None: ...

    def upsert_repository_metadata(
        self,
        repository_id: str,
        full_name: str,
        default_branch: str = "main",
        last_indexed_commit: str | None = None,
    ) -> None: ...

    def upsert_chunks(
        self, chunks: list[CodeChunk], vectors: list[list[float]]
    ) -> int: ...

    def delete_file_chunks(self, repository_id: str, file_path: str) -> None: ...

    def delete_repository_chunks(self, repository_id: str) -> None: ...

    def semantic_search(
        self,
        repository_id: str,
        query_vector: list[float],
        limit: int = 12,
        language: str | None = None,
    ) -> list[dict]: ...

    def scroll_chunks(
        self,
        repository_id: str,
        language: str | None = None,
        limit: int = 400,
    ) -> list[dict]: ...


class PgVectorStore:
    """PostgreSQL + pgvector implementation of repository and code chunk storage."""

    def __init__(self, db_manager: DatabaseManager | None = None) -> None:
        self.db = db_manager or get_db_manager()
        self._schema_initialized = False

    def ensure_collection(self) -> None:
        if not self._schema_initialized:
            init_database(self.db)
            self._schema_initialized = True

    def upsert_repository_metadata(
        self,
        repository_id: str,
        full_name: str,
        default_branch: str = "main",
        last_indexed_commit: str | None = None,
    ) -> None:
        self.ensure_collection()
        sql = """
        INSERT INTO repositories (id, full_name, default_branch, last_indexed_commit, updated_at)
        VALUES (%s, %s, %s, %s, NOW())
        ON CONFLICT (id) DO UPDATE SET
            full_name = EXCLUDED.full_name,
            default_branch = EXCLUDED.default_branch,
            last_indexed_commit = COALESCE(EXCLUDED.last_indexed_commit, repositories.last_indexed_commit),
            updated_at = NOW();
        """
        with self.db.connection() as conn:
            with conn.transaction():
                with conn.cursor() as cur:
                    cur.execute(
                        sql,
                        (repository_id, full_name, default_branch, last_indexed_commit),
                    )

    def upsert_chunks(
        self, chunks: list[CodeChunk], vectors: list[list[float]]
    ) -> int:
        if not chunks:
            return 0
        if len(chunks) != len(vectors):
            raise ValueError("chunks and vectors must have the same length")

        for vec in vectors:
            if len(vec) != settings.embedding_dim:
                raise ValueError(
                    f"Expected {settings.embedding_dim}-dimensional embedding, got {len(vec)}"
                )

        self.ensure_collection()

        sql = """
        INSERT INTO code_chunks (
            id, repository_id, file_path, symbol_name, chunk_index,
            commit_sha, start_line, end_line, language, content, embedding, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (repository_id, file_path, chunk_index) DO UPDATE SET
            id = EXCLUDED.id,
            symbol_name = EXCLUDED.symbol_name,
            commit_sha = EXCLUDED.commit_sha,
            start_line = EXCLUDED.start_line,
            end_line = EXCLUDED.end_line,
            language = EXCLUDED.language,
            content = EXCLUDED.content,
            embedding = EXCLUDED.embedding,
            updated_at = NOW();
        """

        rows = [
            (
                chunk.chunk_id,
                chunk.repository_id,
                chunk.file_path,
                chunk.symbol_name,
                chunk.chunk_index,
                chunk.commit_sha,
                chunk.start_line,
                chunk.end_line,
                chunk.language,
                chunk.source_code,
                Vector(vector),
            )
            for chunk, vector in zip(chunks, vectors, strict=True)
        ]

        batch_size = 100
        with self.db.connection() as conn:
            with conn.transaction():
                with conn.cursor() as cur:
                    for i in range(0, len(rows), batch_size):
                        cur.executemany(sql, rows[i : i + batch_size])

        return len(rows)

    def delete_file_chunks(self, repository_id: str, file_path: str) -> None:
        self.ensure_collection()
        sql = "DELETE FROM code_chunks WHERE repository_id = %s AND file_path = %s;"
        with self.db.connection() as conn:
            with conn.transaction():
                with conn.cursor() as cur:
                    cur.execute(sql, (repository_id, file_path))

    def delete_repository_chunks(self, repository_id: str) -> None:
        self.ensure_collection()
        with self.db.connection() as conn:
            with conn.transaction():
                with conn.cursor() as cur:
                    cur.execute(
                        "DELETE FROM code_chunks WHERE repository_id = %s;",
                        (repository_id,),
                    )
                    cur.execute(
                        "DELETE FROM repositories WHERE id = %s;",
                        (repository_id,),
                    )

    def semantic_search(
        self,
        repository_id: str,
        query_vector: list[float],
        limit: int = 12,
        language: str | None = None,
    ) -> list[dict]:
        self.ensure_collection()
        vec = Vector(query_vector)
        if language:
            sql = """
            SELECT id, repository_id, file_path, language, symbol_name,
                   chunk_index, start_line, end_line, content,
                   1 - (embedding <=> %s) AS vector_score
            FROM code_chunks
            WHERE repository_id = %s AND language = %s
            ORDER BY embedding <=> %s ASC
            LIMIT %s;
            """
            params = (vec, repository_id, language, vec, limit)
        else:
            sql = """
            SELECT id, repository_id, file_path, language, symbol_name,
                   chunk_index, start_line, end_line, content,
                   1 - (embedding <=> %s) AS vector_score
            FROM code_chunks
            WHERE repository_id = %s
            ORDER BY embedding <=> %s ASC
            LIMIT %s;
            """
            params = (vec, repository_id, vec, limit)

        with self.db.connection() as conn:
            with conn.cursor() as cur:
                cur.execute(sql, params)
                rows = cur.fetchall()

        return [
            {
                "chunk_id": str(row[0]),
                "repository_id": row[1],
                "file_path": row[2],
                "language": row[3],
                "symbol_name": row[4],
                "chunk_index": int(row[5]),
                "start_line": int(row[6]),
                "end_line": int(row[7]),
                "source_code": row[8],
                "vector_score": float(row[9] or 0.0),
            }
            for row in rows
        ]

    def scroll_chunks(
        self,
        repository_id: str,
        language: str | None = None,
        limit: int = 400,
    ) -> list[dict]:
        self.ensure_collection()
        if language:
            sql = """
            SELECT id, repository_id, file_path, language, symbol_name,
                   chunk_index, start_line, end_line, content
            FROM code_chunks
            WHERE repository_id = %s AND language = %s
            ORDER BY file_path ASC, chunk_index ASC
            LIMIT %s;
            """
            params = (repository_id, language, limit)
        else:
            sql = """
            SELECT id, repository_id, file_path, language, symbol_name,
                   chunk_index, start_line, end_line, content
            FROM code_chunks
            WHERE repository_id = %s
            ORDER BY file_path ASC, chunk_index ASC
            LIMIT %s;
            """
            params = (repository_id, limit)

        with self.db.connection() as conn:
            with conn.cursor() as cur:
                cur.execute(sql, params)
                rows = cur.fetchall()

        return [
            {
                "chunk_id": str(row[0]),
                "repository_id": row[1],
                "file_path": row[2],
                "language": row[3],
                "symbol_name": row[4],
                "chunk_index": int(row[5]),
                "start_line": int(row[6]),
                "end_line": int(row[7]),
                "source_code": row[8],
                "vector_score": 0.0,
            }
            for row in rows
        ]


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b, strict=True))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class InMemoryVectorStore:
    """In-memory VectorStore implementation for fast offline unit tests."""

    def __init__(self) -> None:
        self.repositories: dict[str, dict] = {}
        self.chunks: dict[tuple[str, str, int], tuple[dict, list[float]]] = {}

    def ensure_collection(self) -> None:
        return None

    def upsert_repository_metadata(
        self,
        repository_id: str,
        full_name: str,
        default_branch: str = "main",
        last_indexed_commit: str | None = None,
    ) -> None:
        self.repositories[repository_id] = {
            "id": repository_id,
            "full_name": full_name,
            "default_branch": default_branch,
            "last_indexed_commit": last_indexed_commit,
        }

    def upsert_chunks(
        self, chunks: list[CodeChunk], vectors: list[list[float]]
    ) -> int:
        if len(chunks) != len(vectors):
            raise ValueError("chunks and vectors must have the same length")
        for chunk, vec in zip(chunks, vectors, strict=True):
            if len(vec) != settings.embedding_dim:
                raise ValueError(
                    f"Expected {settings.embedding_dim}-dimensional embedding, got {len(vec)}"
                )
            key = (chunk.repository_id, chunk.file_path, chunk.chunk_index)
            self.chunks[key] = (
                {
                    "chunk_id": chunk.chunk_id,
                    "repository_id": chunk.repository_id,
                    "file_path": chunk.file_path,
                    "language": chunk.language,
                    "symbol_name": chunk.symbol_name,
                    "chunk_index": chunk.chunk_index,
                    "start_line": chunk.start_line,
                    "end_line": chunk.end_line,
                    "source_code": chunk.source_code,
                },
                list(vec),
            )
        return len(chunks)

    def delete_file_chunks(self, repository_id: str, file_path: str) -> None:
        keys = [
            k for k in self.chunks if k[0] == repository_id and k[1] == file_path
        ]
        for k in keys:
            del self.chunks[k]

    def delete_repository_chunks(self, repository_id: str) -> None:
        keys = [k for k in self.chunks if k[0] == repository_id]
        for k in keys:
            del self.chunks[k]
        self.repositories.pop(repository_id, None)

    def semantic_search(
        self,
        repository_id: str,
        query_vector: list[float],
        limit: int = 12,
        language: str | None = None,
    ) -> list[dict]:
        scored = []
        for (repo_id, _path, _idx), (meta, vec) in self.chunks.items():
            if repo_id != repository_id:
                continue
            if language and meta["language"] != language:
                continue
            score = _cosine_similarity(query_vector, vec)
            scored.append({**meta, "vector_score": float(score)})
        scored.sort(key=lambda item: item["vector_score"], reverse=True)
        return scored[:limit]

    def scroll_chunks(
        self,
        repository_id: str,
        language: str | None = None,
        limit: int = 400,
    ) -> list[dict]:
        items = []
        for (repo_id, _path, _idx), (meta, _vec) in self.chunks.items():
            if repo_id != repository_id:
                continue
            if language and meta["language"] != language:
                continue
            items.append({**meta, "vector_score": 0.0})
        return items[:limit]


@lru_cache(maxsize=1)
def get_vector_store() -> PgVectorStore:
    return PgVectorStore()
