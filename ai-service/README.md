# CodeMind AI — Python FastAPI AI Service

Handles repository parsing, code chunking, embedding generation (`all-MiniLM-L6-v2`, 384 dimensions), Neon PostgreSQL + `pgvector` storage, hybrid RAG retrieval, and LangGraph agent orchestration.

## Database Schema (Neon PostgreSQL + pgvector)

On startup (and idempotently via `app/db/schema.py`), the service enables `CREATE EXTENSION IF NOT EXISTS vector;` and creates:
- `repositories`: Tracks indexed repository metadata (`id`, `full_name`, `default_branch`, `last_indexed_commit`).
- `code_chunks`: Stores code chunks, metadata, and `embedding VECTOR(384)` with a `UNIQUE (repository_id, file_path, chunk_index)` constraint and an HNSW cosine index (`vector_cosine_ops`).

## Neon Setup

1. Create a Neon PostgreSQL project at https://neon.tech and copy the pooled connection string (`?sslmode=require`).
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, `GROQ_API_KEY`, and `AI_SERVICE_API_KEY`.
3. Start the service; `init_database()` automatically enables `pgvector` and creates tables/indexes idempotently.

## Local Setup

```bash
uv venv .venv
uv pip install -r requirements.txt
.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

## Optional Qdrant-to-Neon Migration

If migrating legacy data from Qdrant:
```bash
python scripts/migrate_qdrant_to_neon.py --qdrant-url http://localhost:6333 --database-url "postgresql://..."
```

## Tests

```bash
.venv\Scripts\python.exe -m pytest -v
```

## Troubleshooting

- **`DATABASE_URL is not configured`**: Ensure `DATABASE_URL` is set in `ai-service/.env` with `?sslmode=require`.
- **`extension "vector" is not available`**: Ensure your PostgreSQL instance has `pgvector` enabled (Neon includes `pgvector` by default).
