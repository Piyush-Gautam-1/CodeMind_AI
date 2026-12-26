from pathlib import Path
from unittest.mock import MagicMock
from app.db.repository_store import InMemoryVectorStore
from app.ingestion.chunker import chunk_source_file
from app.services.evaluation_service import (
    compute_documentation_coverage,
    compute_precision_at_k,
    evaluate_retrieval_dataset,
)


def test_precision_at_k_math():
    assert compute_precision_at_k(["a.py", "b.py", "c.py", "d.py", "e.py"], ["a.py", "c.py"], k=5) == 0.4


def test_sample_repo_evaluation_and_doc_coverage(monkeypatch):
    sample_root = Path(__file__).resolve().parents[2] / "sample-repo"
    store = InMemoryVectorStore()

    all_chunks = []
    for py_file in sample_root.rglob("*.py"):
        rel = py_file.relative_to(sample_root).as_posix()
        content = py_file.read_text(encoding="utf-8")
        all_chunks.extend(
            chunk_source_file("sample_repo_1", rel, "python", content, "sample_sha")
        )

    store.upsert_chunks(all_chunks, [[0.25] * 384 for _ in all_chunks])

    mock_embed = MagicMock()
    mock_embed.embed_query.return_value = [0.25] * 384
    monkeypatch.setattr("app.rag.retriever.get_embedding_service", lambda: mock_embed)

    eval_result = evaluate_retrieval_dataset(
        repository_id="sample_repo_1",
        dataset=[
            {"query": "How does login_user hash passwords?", "expected_files": ["auth/login.py"]},
            {"query": "format_currency amount cents", "expected_files": ["utils/formatters.py"]},
        ],
        vector_store=store,
    )
    assert eval_result["total_cases"] == 2
    assert eval_result["average_precision_at_5"] > 0

    cov = compute_documentation_coverage("sample_repo_1", vector_store=store)
    assert cov["eligible_symbols"] >= 3
    assert cov["documented_symbols"] >= 2
    assert cov["coverage_ratio"] > 0
