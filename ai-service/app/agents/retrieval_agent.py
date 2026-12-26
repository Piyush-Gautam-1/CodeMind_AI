from app.db.repository_store import VectorStore
from app.rag.reranker import rerank_chunks
from app.rag.retriever import hybrid_retrieve


def run_retrieval_agent(
    state: dict,
    vector_store: VectorStore | None = None,
) -> dict:
    repository_id = state.get("repository_id", "")
    if not repository_id:
        return {**state, "retrieved_chunks": []}
    task_type = state.get("task_type", "general")
    custom_query = state.get("query") or ""

    queries = []
    if task_type == "architecture":
        queries = [
            "main application entry point server app router",
            "database models schema authentication middleware routes",
            "package.json requirements.txt dependencies configuration",
        ]
    elif task_type == "bug_investigation":
        title = state.get("issue_title") or ""
        desc = state.get("issue_description") or ""
        queries = [f"{title} {desc}".strip() or custom_query]
    elif task_type == "documentation":
        category = state.get("doc_category", "readme")
        queries = [f"{category} {custom_query}".strip()]
    elif task_type == "code_review":
        queries = [custom_query or state.get("file_path") or "review code"]
    else:
        queries = [custom_query]

    merged: dict[str, dict] = {}
    for q in queries:
        if not q:
            continue
        hits = hybrid_retrieve(
            repository_id=repository_id,
            query=q,
            top_k=10,
            file_filter=state.get("file_path"),
            vector_store=vector_store,
        )
        ranked = rerank_chunks(hits, query=q, top_k=6)
        for chunk in ranked:
            cid = chunk["chunk_id"]
            if cid not in merged or chunk["score"] > merged[cid]["score"]:
                merged[cid] = chunk

    sorted_chunks = sorted(
        merged.values(), key=lambda c: c.get("score", 0.0), reverse=True
    )[:12]

    return {
        **state,
        "retrieved_chunks": sorted_chunks,
    }
