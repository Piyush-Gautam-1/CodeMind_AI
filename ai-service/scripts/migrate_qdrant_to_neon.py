"""
Optional one-time migration script to transfer existing vectors and metadata
from a Qdrant collection into Neon PostgreSQL (pgvector).

Usage:
    python scripts/migrate_qdrant_to_neon.py \
        --qdrant-url http://localhost:6333 \
        --qdrant-collection codemind_chunks \
        --database-url postgresql://user:pass@host/db?sslmode=require
"""

import argparse
import logging
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db.connection import DatabaseManager
from app.db.repository_store import PgVectorStore
from app.db.schema import init_database
from app.ingestion.chunker import CodeChunk

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("migrate_qdrant_to_neon")


def migrate(
    qdrant_url: str,
    qdrant_api_key: str | None,
    collection_name: str,
    database_url: str,
    batch_size: int = 100,
) -> int:
    try:
        from qdrant_client import QdrantClient
    except ImportError as exc:
        raise RuntimeError(
            "qdrant-client is required only for running this migration script. "
            "Install it temporarily with: pip install qdrant-client"
        ) from exc

    qclient = QdrantClient(url=qdrant_url, api_key=qdrant_api_key or None, timeout=30)
    db = DatabaseManager(database_url=database_url)
    init_database(db)
    pg_store = PgVectorStore(db_manager=db)

    total_transferred = 0
    offset = None

    try:
        while True:
            points, next_offset = qclient.scroll(
                collection_name=collection_name,
                limit=batch_size,
                offset=offset,
                with_payload=True,
                with_vectors=True,
            )
            if not points:
                break

            chunks: list[CodeChunk] = []
            vectors: list[list[float]] = []

            for pt in points:
                payload = pt.payload or {}
                vec = pt.vector
                if not isinstance(vec, list):
                    continue
                try:
                    chunk_uuid = str(uuid.UUID(str(pt.id)))
                except ValueError:
                    chunk_uuid = str(uuid.uuid5(uuid.NAMESPACE_URL, str(pt.id)))

                chunks.append(
                    CodeChunk(
                        chunk_id=chunk_uuid,
                        repository_id=str(payload.get("repository_id", "")),
                        file_path=str(payload.get("file_path", "")),
                        language=str(payload.get("language", "")),
                        symbol_name=str(payload.get("symbol_name", "")),
                        chunk_index=int(payload.get("chunk_index", 0)),
                        commit_sha=str(payload.get("commit_sha", "")),
                        start_line=int(payload.get("start_line", 1)),
                        end_line=int(payload.get("end_line", 1)),
                        source_code=str(payload.get("source_code", "")),
                    )
                )
                vectors.append([float(x) for x in vec])

            if chunks:
                pg_store.upsert_chunks(chunks, vectors)
                total_transferred += len(chunks)
                logger.info("Transferred %d chunks so far...", total_transferred)

            if next_offset is None:
                break
            offset = next_offset

        with db.connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM code_chunks;")
                pg_count = int(cur.fetchone()[0])

        logger.info(
            "Migration finished. Transferred %d records; Neon code_chunks count = %d",
            total_transferred,
            pg_count,
        )
        return total_transferred
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Migrate Qdrant vectors to Neon pgvector.")
    parser.add_argument("--qdrant-url", required=True)
    parser.add_argument("--qdrant-api-key", default="")
    parser.add_argument("--qdrant-collection", default="codemind_chunks")
    parser.add_argument("--database-url", required=True)
    parser.add_argument("--batch-size", type=int, default=100)
    args = parser.parse_args()

    migrate(
        qdrant_url=args.qdrant_url,
        qdrant_api_key=args.qdrant_api_key,
        collection_name=args.qdrant_collection,
        database_url=args.database_url,
        batch_size=args.batch_size,
    )


if __name__ == "__main__":
    main()
