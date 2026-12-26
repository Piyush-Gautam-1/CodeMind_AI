# CodeMind AI

> **"Understand any codebase. Debug faster. Ship smarter."**

CodeMind AI is a production-quality full-stack AI engineering assistant that connects to GitHub repositories, indexes source code into Neon PostgreSQL (`pgvector`) embeddings, and provides grounded codebase Q&A, architecture exploration, function search, GitHub issue investigation, documentation generation, code review, incremental webhook synchronization, and retrieval evaluation.

---

## Architecture

```text
React Frontend (Vite + Tailwind + Mermaid)
       │
       ▼
Node.js + Express Backend ──────► MongoDB Atlas (Users, Repos, Jobs, Chats, Analyses, Eval)
       │                    └────► GitHub REST API / OAuth / Webhooks
       ▼
Python FastAPI AI Service
  ├── Repository Parser (Python AST + Structural) & Deterministic Chunker
  ├── Sentence Transformers (all-MiniLM-L6-v2, 384-dim)
  ├── Neon PostgreSQL + pgvector (Cosine Similarity + HNSW Index)
  ├── Hybrid RAG Retrieval + Reranker
  └── LangGraph Multi-Agent System ──► Groq LLM API
```

---

## Features

- **Authentication & Security:** JWT auth, protected routes, AES-256-GCM encrypted GitHub tokens at rest, rate limiting, and untrusted-code prompt-injection guardrails.
- **GitHub Integration & Indexing:** OAuth + public URL connection, file filtering, AST/structural chunking, deterministic UUIDv5 chunk IDs, background `IndexingJob` tracking, and 3-panel Repository Explorer.
- **AI Codebase Chat:** Hybrid semantic + keyword retrieval, reranking, Groq LLM answers with clickable source citations, and conversation history.
- **LangGraph Multi-Agent Workflows:**
  - Architecture Explorer with Mermaid diagrams
  - Relevant Function Finder
  - GitHub Issue Analyzer & Bug Investigation Agent (separating verified findings from hypotheses)
  - Documentation Generator (8 categories, preview, Markdown editor, `.md` export)
  - Code Review Agent (severity-classified findings & suggestions)
- **Incremental Synchronization:** HMAC-SHA256 verified GitHub webhooks (`POST /api/webhooks/github`) and manual `Sync` fallback (`POST /api/repositories/:id/sync`).
- **Evaluation Dashboard:** Real measured indexing durations, Retrieval Precision@5, human-reviewed correctness/hallucination rates, and documentation coverage.

---

## Environment Variables

Copy `.env.example` to `.env` in each service:

- **Backend (`backend/.env.example`):** `PORT`, `CLIENT_URL`, `MONGODB_URI`, `JWT_SECRET`, `TOKEN_ENCRYPTION_KEY`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL`, `GITHUB_WEBHOOK_SECRET`, `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`
- **AI Service (`ai-service/.env.example`):** `PORT`, `AI_SERVICE_API_KEY`, `ALLOWED_ORIGINS`, `GROQ_API_KEY`, `GROQ_MODEL`, `DATABASE_URL`, `EMBEDDING_MODEL`
- **Frontend (`frontend/.env.example`):** `VITE_API_BASE_URL`

---

## Local Development

### 1. Backend (`backend/`)
```bash
cd backend
npm install
npm run dev
```

### 2. AI Service (`ai-service/`)
```bash
cd ai-service
uv venv .venv
uv pip install -r requirements.txt
.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

### 3. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```

---

## Testing

```bash
# Backend unit & API tests
cd backend && npm test

# Python AI service tests (ingestion, RAG, LangGraph agents, sync, evaluation)
cd ai-service && .venv\Scripts\python -m pytest -v

# Frontend production build check
cd frontend && npm run build
```

---

## Deployment

- **Frontend (Vercel):** Deploy `frontend/` with [vercel.json](file:///c:/Users/piyus/OneDrive/Desktop/CodeGIt%20AI/frontend/vercel.json) and set `VITE_API_BASE_URL` to your Render backend URL.
- **Backend & AI Service (Render):** Use the root [render.yaml](file:///c:/Users/piyus/OneDrive/Desktop/CodeGIt%20AI/render.yaml) Blueprint to deploy `codemind-backend` (`/api/health`) and `codemind-ai-service` (`/health`, via [Dockerfile](file:///c:/Users/piyus/OneDrive/Desktop/CodeGIt%20AI/ai-service/Dockerfile)).
- **Databases:** Connect `MONGODB_URI` to MongoDB Atlas and `DATABASE_URL` to Neon PostgreSQL (`?sslmode=require`).

---

## Documentation

- [API_DOCS.md](file:///c:/Users/piyus/OneDrive/Desktop/CodeGIt%20AI/API_DOCS.md) — Complete REST API reference
- [DEVELOPMENT_LOG.md](file:///c:/Users/piyus/OneDrive/Desktop/CodeGIt%20AI/DEVELOPMENT_LOG.md) — Phase-by-phase implementation record
- [LEARNING_GUIDE.md](file:///c:/Users/piyus/OneDrive/Desktop/CodeGIt%20AI/LEARNING_GUIDE.md) — Module-by-module architectural guide
