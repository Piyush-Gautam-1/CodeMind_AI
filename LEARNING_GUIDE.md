# CodeMind AI — Learning Guide

This guide documents how each service and module in CodeMind AI works, why it exists, and how data flows across the system. It is updated at the end of each development phase.

---

## System Overview

CodeMind AI separates concerns into three independent services:
1. **Frontend (`frontend/`)**: React + Vite + Tailwind CSS UI. Never holds API secrets or GitHub tokens.
2. **Backend (`backend/`)**: Node.js + Express + MongoDB. Owns user authentication, GitHub OAuth, encrypted GitHub tokens, repository ownership, job tracking, and proxying AI requests.
3. **AI Service (`ai-service/`)**: Python + FastAPI. Owns code parsing, chunking, embeddings, Neon PostgreSQL (`pgvector`) search, RAG, and LangGraph agents.

---

## Phase 1 Modules

### `backend/src/config/env.js`
- **What:** Validates and exports typed environment configuration.
- **Why:** Fails fast on missing secrets (`JWT_SECRET`, `MONGODB_URI`, etc.) instead of failing silently at runtime.

### `backend/src/models/User.js`
- **What:** Mongoose schema for users, including `passwordHash` and `githubAccessToken` (stored encrypted, excluded from default queries via `select: false`).
- **Why:** Ensures user credentials and GitHub tokens are never accidentally serialized to API responses.

### `backend/src/middleware/auth.js`
- **What:** Verifies JWT Bearer tokens and attaches `req.user` to protected routes.
- **Why:** Enforces authentication and repository ownership across all private endpoints.

### `ai-service/app/core/security.py`
- **What:** Verifies the `X-AI-Service-Key` header on internal requests from the Node.js backend.
- **Why:** Prevents unauthorized direct access to the Python AI service.

---

## Phase 2 Modules

### `backend/src/services/githubService.js`
- **What:** Wraps GitHub OAuth token exchange, `/user`, `/user/repos`, `/repos/:owner/:repo`, and GitHub URL parsing.
- **Why:** Centralizes all GitHub REST API calls and normalizes repository metadata before saving to MongoDB.

### `backend/src/controllers/githubController.js` & `repositoryController.js`
- **What:** Handles GitHub OAuth state signing/verification, encrypted token storage (`encryptText`/`decryptText`), and repository CRUD with strict `userId` ownership checks.
- **Why:** Ensures GitHub access tokens never leave the backend and users can only manage their own repositories.

---

## Phase 3 Modules

### `ai-service/app/ingestion/chunker.py` & `parser.py`
- **What:** Parses Python via `ast` and JS/TS/Go/Rust/Java/C/PHP via structural patterns, splitting files into function/class-aligned chunks with deterministic UUIDv5 IDs.
- **Why:** Prevents sending whole files to the LLM and allows re-indexing modified files without duplicating vectors in Qdrant.

### `ai-service/app/db/connection.py`, `schema.py`, & `repository_store.py`
- **What:** Manages pooled Neon PostgreSQL connections (`psycopg_pool` + `pgvector`), idempotently creates the `code_chunks` (`VECTOR(384)`) table and HNSW cosine index, and performs batch upserts and `<=>` cosine similarity queries.
- **Why:** Replaces Qdrant with serverless Neon PostgreSQL while preserving exact 384-dim cosine similarity, repository isolation, and LangGraph agent contracts.

---

## Phase 4 Modules

### `ai-service/app/rag/retriever.py` & `reranker.py`
- **What:** Combines Qdrant cosine similarity search with repository-scoped keyword/symbol matching and reranks results by vector score, keyword overlap, and exact symbol/path match.
- **Why:** Pure semantic search can miss exact function names or API paths; hybrid retrieval + reranking improves precision.

### `ai-service/app/rag/prompt_builder.py` & `rag_pipeline.py`
- **What:** Wraps retrieved chunks into numbered `[Source N]` blocks, instructs Groq to cite only observed code and treat repo text as untrusted data, and returns structured source references.
- **Why:** Grounds every answer in actual repository evidence and enables clickable citations in the UI.

---

## Phase 5 Modules

### `ai-service/app/agents/graph.py`
- **What:** Compiles a LangGraph `StateGraph` that runs `retrieval_agent` first and conditionally routes to `repository_agent`, `bug_agent`, `documentation_agent`, or `code_review_agent`.
- **Why:** Centralizes retrieval, enforces shared `AgentState`, and gives each specialized agent focused context and structured output schemas.

---

## Phase 6 Modules

### `backend/src/controllers/webhookController.js` & `ai-service/app/ingestion/indexer.py` (`sync_repository_changes`)
- **What:** Verifies `X-Hub-Signature-256` with `crypto.timingSafeEqual`, extracts changed/deleted/renamed files from push events or GitHub Compare API, deletes stale chunks by `repository_id` + `file_path`, and re-indexes only modified/added files.
- **Why:** Keeps vector embeddings in sync with repository commits without re-indexing the entire codebase on every push.

---

## Phase 7 Modules

### `ai-service/app/services/evaluation_service.py` & `backend/src/controllers/evaluationController.js`
- **What:** Computes Retrieval Precision@5 against labeled `(query, expected_files)` datasets, measures symbol docstring coverage, and aggregates real `IndexingJob`, `IssueAnalysis`, and `EvaluationRun` records.
- **Why:** Provides verifiable, non-fabricated retrieval and indexing metrics instead of hardcoded benchmarks.
