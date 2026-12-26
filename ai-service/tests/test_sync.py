import asyncio
from unittest.mock import AsyncMock, MagicMock
from app.db.repository_store import InMemoryVectorStore
from app.ingestion.chunker import chunk_source_file
from app.ingestion.indexer import sync_repository_changes
from app.vectorstore.repository_search import scroll_repository_chunks


def test_incremental_sync_removes_deleted_and_updates_modified(monkeypatch):
    store = InMemoryVectorStore()
    c_keep = chunk_source_file("repo_sync", "keep.py", "python", "def keep(): pass", "c1")
    c_del = chunk_source_file("repo_sync", "old.py", "python", "def old(): pass", "c1")
    c_mod = chunk_source_file("repo_sync", "app.py", "python", "def v1(): pass", "c1")
    all_init = c_keep + c_del + c_mod
    store.upsert_chunks(all_init, [[0.1] * 384 for _ in all_init])

    mock_embed = MagicMock()
    mock_embed.embed_texts.side_effect = lambda texts: [[0.2] * 384 for _ in texts]

    monkeypatch.setattr(
        "app.ingestion.indexer.fetch_file_content",
        AsyncMock(return_value="def v2():\n    return 2\n"),
    )

    res = asyncio.run(
        sync_repository_changes(
            repository_id="repo_sync",
            full_name="org/repo",
            commit_sha="c2",
            added_files=[],
            modified_files=["app.py"],
            removed_files=["old.py"],
            vector_store=store,
            embedding_service=mock_embed,
        )
    )

    assert res["deleted_files"] == 1
    assert res["updated_files"] == 1

    remaining = scroll_repository_chunks("repo_sync", vector_store=store)
    paths = {c["file_path"] for c in remaining}
    assert "keep.py" in paths
    assert "old.py" not in paths
    assert "app.py" in paths
    app_chunks = [c for c in remaining if c["file_path"] == "app.py"]
    assert "def v2()" in app_chunks[0]["source_code"]
