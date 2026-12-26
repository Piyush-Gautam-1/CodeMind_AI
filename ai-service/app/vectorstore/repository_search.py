from app.db.repository_store import VectorStore, get_vector_store


def semantic_search_chunks(
    repository_id: str,
    query_vector: list[float],
    limit: int = 12,
    language: str | None = None,
    vector_store: VectorStore | None = None,
) -> list[dict]:
    store = vector_store or get_vector_store()
    return store.semantic_search(
        repository_id=repository_id,
        query_vector=query_vector,
        limit=limit,
        language=language,
    )


def scroll_repository_chunks(
    repository_id: str,
    language: str | None = None,
    limit: int = 400,
    vector_store: VectorStore | None = None,
) -> list[dict]:
    store = vector_store or get_vector_store()
    return store.scroll_chunks(
        repository_id=repository_id,
        language=language,
        limit=limit,
    )
