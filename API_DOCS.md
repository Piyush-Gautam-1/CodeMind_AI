# CodeMind AI — API Documentation

Base URL (Backend): `http://localhost:5000/api`  
Base URL (AI Service, internal): `http://localhost:8000`

---

## Health Checks

### `GET /api/health` (Backend)
Returns service status and MongoDB connection state.

### `GET /health` (AI Service)
Returns AI service status.

---

## Authentication (`/api/auth`)

### `POST /api/auth/register`
- **Body:** `{ "name": string, "email": string, "password": string }`
- **Response (`201`):** `{ "success": true, "data": { "user": {...}, "token": string } }`

### `POST /api/auth/login`
- **Body:** `{ "email": string, "password": string }`
- **Response (`200`):** `{ "success": true, "data": { "user": {...}, "token": string } }`

### `POST /api/auth/logout`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "message": "Logged out successfully" }`

### `GET /api/auth/me`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "user": {...} } }`

### `PATCH /api/auth/profile`
- **Headers:** `Authorization: Bearer <token>`
- **Body:** `{ "name": string }`
- **Response (`200`):** `{ "success": true, "data": { "user": {...} } }`

---

## GitHub Integration (`/api/github`)

### `GET /api/github/connect`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "url": "https://github.com/login/oauth/authorize?..." } }`

### `GET /api/github/callback`
- **Query:** `code`, `state`
- Exchanges OAuth code for access token, encrypts token at rest, updates `User`, and redirects to frontend.

### `POST /api/github/disconnect`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "user": {...} } }`

### `GET /api/github/repositories`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "repositories": [...] } }`

---

## Repositories (`/api/repositories`)

### `POST /api/repositories/connect`
- **Headers:** `Authorization: Bearer <token>`
- **Body:** `{ "repoUrl": "https://github.com/owner/repo" }` OR `{ "fullName": "owner/repo" }`
- **Response (`201`):** `{ "success": true, "data": { "repository": {...} } }`

### `GET /api/repositories`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "repositories": [...] } }`

### `GET /api/repositories/:id`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "repository": {...} } }`

### `DELETE /api/repositories/:id`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "message": "Repository disconnected successfully." }`

### `POST /api/repositories/:id/index`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`202`):** `{ "success": true, "data": { "job": {...}, "repository": {...} } }`

### `GET /api/repositories/:id/status`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "indexingStatus": string, "stats": {...}, "lastIndexedCommit": string, "latestJob": {...} } }`

### `GET /api/repositories/:id/tree`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "fileTree": [...] } }`

### `GET /api/repositories/:id/file?path=<filePath>`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "path": string, "ref": string, "content": string } }`

---

## AI Code Chat & Function Search (`/api/chat`)

### `POST /api/chat`
- **Headers:** `Authorization: Bearer <token>`
- **Body:** `{ "repositoryId": string, "conversationId"?: string, "message": string, "fileFilter"?: string }`
- **Response (`200`):** `{ "success": true, "data": { "conversation": {...}, "insufficientEvidence": boolean } }`

### `GET /api/chat/history/:repositoryId`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "data": { "conversations": [...] } }`

### `DELETE /api/chat/:conversationId`
- **Headers:** `Authorization: Bearer <token>`
- **Response (`200`):** `{ "success": true, "message": "Conversation deleted." }`

### `POST /api/chat/search`
- **Headers:** `Authorization: Bearer <token>`
- **Body:** `{ "repositoryId": string, "query": string, "language"?: string, "topK"?: number }`
- **Response (`200`):** `{ "success": true, "data": { "results": [...] } }`

---

## Architecture, Issues, Docs & Code Review

### `POST /api/architecture/:repositoryId/analyze` & `GET /api/architecture/:repositoryId`
Generates or retrieves the grounded architecture report + Mermaid diagram.

### `POST /api/issues/analyze`, `GET /api/issues/:id`, `GET /api/issues/repository/:repositoryId`
Analyzes a GitHub issue URL or description and stores a structured bug investigation report.

### `POST /api/docs/generate`, `GET /api/docs/:repositoryId`, `PATCH /api/docs/:docId`, `GET /api/docs/:repositoryId/export?category=readme`
Generates, lists, edits, and exports Markdown documentation.

### `POST /api/review`
- **Body:** `{ "repositoryId": string, "filePath"?: string, "codeSnippet"?: string }`
- **Response (`200`):** `{ "success": true, "data": { "review": { "summary", "overall_risk", "findings": [...] } } }`

---

## Synchronization & Webhooks

### `POST /api/repositories/:id/sync`
- **Headers:** `Authorization: Bearer <token>`
- Compares `lastIndexedCommit` with HEAD on `defaultBranch` and incrementally updates Neon `pgvector` embeddings.

### `POST /api/webhooks/github`
- **Headers:** `X-Hub-Signature-256`, `X-GitHub-Event`
- Verifies HMAC-SHA256 webhook signature and incrementally syncs `added`, `modified`, and `removed` files on `push` events.

---

## Evaluation & Metrics (`/api/evaluation`)

### `GET /api/evaluation/metrics`
- **Headers:** `Authorization: Bearer <token>`
- Returns measured indexing durations, Precision@5, human-reviewed correctness/hallucination rates, and documentation coverage.

### `POST /api/evaluation/run`
- **Headers:** `Authorization: Bearer <token>`
- **Body:** `{ "repositoryId": string, "dataset": [{ "query": string, "expectedFiles": string[] }] }`

### `PATCH /api/evaluation/:id/review`
- **Headers:** `Authorization: Bearer <token>`
- **Body:** `{ "answerCorrectness": number, "citationAccuracy": number, "hallucinationRate": number, "notes": string }`
