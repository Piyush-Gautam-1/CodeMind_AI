from unittest.mock import MagicMock
from app.agents.graph import _route_after_retrieval, agent_graph
from app.agents.retrieval_agent import run_retrieval_agent
from app.db.repository_store import InMemoryVectorStore
from app.ingestion.chunker import chunk_source_file


def test_langgraph_routing_maps_all_task_types():
    assert _route_after_retrieval({"task_type": "architecture"}) == "repository_agent"
    assert _route_after_retrieval({"task_type": "bug_investigation"}) == "bug_agent"
    assert _route_after_retrieval({"task_type": "documentation"}) == "documentation_agent"
    assert _route_after_retrieval({"task_type": "code_review"}) == "code_review_agent"
    assert agent_graph is not None


def test_retrieval_agent_populates_chunks_from_vectorstore(monkeypatch):
    mock_embed = MagicMock()
    mock_embed.embed_query.return_value = [0.3] * 384
    monkeypatch.setattr("app.rag.retriever.get_embedding_service", lambda: mock_embed)

    store = InMemoryVectorStore()
    chunks = chunk_source_file(
        repository_id="repo_agent_test",
        file_path="app/server.js",
        language="javascript",
        source_code="export function startServer() {\n  return 5000;\n}\n",
        commit_sha="111",
    )
    store.upsert_chunks(chunks, [[0.3] * 384 for _ in chunks])

    state = run_retrieval_agent(
        {
            "task_type": "bug_investigation",
            "repository_id": "repo_agent_test",
            "issue_title": "startServer port issue",
            "issue_description": "startServer returns wrong port",
        },
        vector_store=store,
    )
    assert len(state["retrieved_chunks"]) >= 1
    assert state["retrieved_chunks"][0]["file_path"] == "app/server.js"
