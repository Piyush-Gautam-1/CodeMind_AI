import re
from app.db.repository_store import VectorStore
from app.embeddings.embedding_service import get_embedding_service
from app.vectorstore.repository_search import (
    scroll_repository_chunks,
    semantic_search_chunks,
)

_TOKEN_RE = re.compile(r"[A-Za-z_][A-Za-z0-9_]{1,}")


def tokenize_query(query: str) -> list[str]:
    return [t.lower() for t in _TOKEN_RE.findall(query)]


def _keyword_score(chunk: dict, tokens: list[str]) -> float:
    if not tokens:
        return 0.0
    file_path = chunk.get("file_path", "").lower()
    symbol = chunk.get("symbol_name", "").lower()
    code = chunk.get("source_code", "").lower()

    hits = 0.0
    for token in tokens:
        if token in symbol:
            hits += 2.0
        elif token in file_path:
            hits += 1.5
        elif token in code:
            hits += 1.0
    return hits / max(len(tokens) * 2.0, 1.0)


def hybrid_retrieve(
    repository_id: str,
    query: str,
    top_k: int = 12,
    language: str | None = None,
    file_filter: str | None = None,
    vector_store: VectorStore | None = None,
    query_vector: list[float] | None = None,
) -> list[dict]:
    tokens = tokenize_query(query)
    if query_vector is None:
        query_vector = get_embedding_service().embed_query(query)

    semantic_hits = semantic_search_chunks(
        repository_id=repository_id,
        query_vector=query_vector,
        limit=top_k,
        language=language,
        vector_store=vector_store,
    )

    all_repo_chunks = scroll_repository_chunks(
        repository_id=repository_id,
        language=language,
        limit=400,
        vector_store=vector_store,
    )

    merged: dict[str, dict] = {}
    for chunk in semantic_hits:
        merged[chunk["chunk_id"]] = {
            **chunk,
            "keyword_score": _keyword_score(chunk, tokens),
        }

    for chunk in all_repo_chunks:
        kw_score = _keyword_score(chunk, tokens)
        if kw_score <= 0:
            continue
        cid = chunk["chunk_id"]
        if cid not in merged:
            merged[cid] = {
                **chunk,
                "keyword_score": kw_score,
            }

    candidates = list(merged.values())
    if file_filter:
        prefix = file_filter.lower()
        filtered = [c for c in candidates if prefix in c.get("file_path", "").lower()]
        if filtered:
            candidates = filtered

    return candidates
