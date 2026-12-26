from app.db.repository_store import VectorStore
from app.rag.reranker import rerank_chunks
from app.rag.retriever import hybrid_retrieve
from app.vectorstore.repository_search import scroll_repository_chunks


def compute_precision_at_k(
    retrieved_paths: list[str],
    expected_paths: list[str],
    k: int = 5,
) -> float:
    if k <= 0:
        return 0.0
    expected_set = {p.strip() for p in expected_paths if p.strip()}
    top_k = retrieved_paths[:k]
    relevant_hits = sum(1 for path in top_k if path in expected_set)
    return round(relevant_hits / k, 4)


def evaluate_retrieval_dataset(
    repository_id: str,
    dataset: list[dict],
    vector_store: VectorStore | None = None,
) -> dict:
    results = []
    for item in dataset:
        query = item["query"]
        expected = item.get("expected_files", [])
        candidates = hybrid_retrieve(
            repository_id=repository_id,
            query=query,
            top_k=15,
            vector_store=vector_store,
        )
        ranked = rerank_chunks(candidates, query=query, top_k=5)
        retrieved_files = [c["file_path"] for c in ranked]
        precision = compute_precision_at_k(retrieved_files, expected, k=5)
        results.append(
            {
                "query": query,
                "expected_files": expected,
                "retrieved_files": retrieved_files,
                "precision_at_5": precision,
            }
        )

    avg_precision = (
        round(sum(r["precision_at_5"] for r in results) / len(results), 4)
        if results
        else None
    )
    return {
        "average_precision_at_5": avg_precision,
        "total_cases": len(results),
        "cases": results,
    }


def compute_documentation_coverage(
    repository_id: str,
    vector_store: VectorStore | None = None,
) -> dict:
    chunks = scroll_repository_chunks(
        repository_id=repository_id,
        limit=500,
        vector_store=vector_store,
    )
    eligible = [
        c
        for c in chunks
        if c.get("symbol_name") not in {"", "module_header", "file_block"}
    ]
    documented = [
        c
        for c in eligible
        if '"""' in c.get("source_code", "")
        or "'''" in c.get("source_code", "")
        or "/**" in c.get("source_code", "")
    ]
    coverage = round(len(documented) / len(eligible), 4) if eligible else 0.0
    return {
        "eligible_symbols": len(eligible),
        "documented_symbols": len(documented),
        "coverage_ratio": coverage,
    }
