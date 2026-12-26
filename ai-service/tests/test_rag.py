from app.db.repository_store import InMemoryVectorStore
from app.ingestion.chunker import chunk_source_file
from app.rag.prompt_builder import build_rag_messages
from app.rag.reranker import rerank_chunks
from app.rag.retriever import hybrid_retrieve


def test_hybrid_retrieve_prevents_cross_repo_leakage():
    store = InMemoryVectorStore()
    chunks_a = chunk_source_file(
        repository_id="repo_a",
        file_path="auth.py",
        language="python",
        source_code="def login_user(email):\n    return 'ok'\n",
        commit_sha="aaa",
    )
    chunks_b = chunk_source_file(
        repository_id="repo_b",
        file_path="secret.py",
        language="python",
        source_code="def login_user(email):\n    return 'secret_repo_b'\n",
        commit_sha="bbb",
    )
    store.upsert_chunks(chunks_a, [[0.2] * 384 for _ in chunks_a])
    store.upsert_chunks(chunks_b, [[0.9] * 384 for _ in chunks_b])

    results = hybrid_retrieve(
        repository_id="repo_a",
        query="login_user",
        vector_store=store,
        query_vector=[0.2] * 384,
    )
    assert len(results) >= 1
    assert all(r["repository_id"] == "repo_a" for r in results)


def test_reranker_boosts_exact_symbol_match():
    candidates = [
        {
            "chunk_id": "1",
            "file_path": "utils.py",
            "symbol_name": "helper",
            "vector_score": 0.7,
            "keyword_score": 0.2,
            "source_code": "def helper(): pass",
            "language": "python",
            "start_line": 1,
            "end_line": 1,
        },
        {
            "chunk_id": "2",
            "file_path": "auth.py",
            "symbol_name": "login_user",
            "vector_score": 0.65,
            "keyword_score": 0.5,
            "source_code": "def login_user(): pass",
            "language": "python",
            "start_line": 1,
            "end_line": 1,
        },
    ]
    ranked = rerank_chunks(candidates, query="How does login_user work?", top_k=2)
    assert ranked[0]["symbol_name"] == "login_user"


def test_prompt_builder_includes_sources_and_guardrails():
    messages = build_rag_messages(
        query="Where is login_user?",
        chunks=[
            {
                "file_path": "auth.py",
                "symbol_name": "login_user",
                "language": "python",
                "start_line": 1,
                "end_line": 2,
                "source_code": "def login_user():\n    return True",
            }
        ],
    )
    assert messages[0]["role"] == "system"
    assert "untrusted data" in messages[0]["content"]
    assert "[Source 1]" in messages[1]["content"]
    assert "auth.py" in messages[1]["content"]
