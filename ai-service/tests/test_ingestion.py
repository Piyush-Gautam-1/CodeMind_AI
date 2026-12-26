from app.db.repository_store import InMemoryVectorStore
from app.ingestion.chunker import chunk_source_file, make_chunk_id
from app.ingestion.file_filter import detect_language, should_index_file


def test_file_filter_excludes_ignored_dirs_lockfiles_and_secrets():
    assert should_index_file("node_modules/react/index.js", 100)[0] is False
    assert should_index_file(".git/HEAD", 50)[0] is False
    assert should_index_file("package-lock.json", 500)[0] is False
    assert should_index_file("src/app.min.js", 500)[0] is False
    assert should_index_file(".env", 100)[0] is False
    assert should_index_file(".env.production", 100)[0] is False
    assert should_index_file("certs/server.key", 100)[0] is False
    assert should_index_file("src/large.js", 999_999)[0] is False
    assert should_index_file("src/auth/login.py", 1200) == (True, None)
    assert detect_language("src/components/Button.tsx") == "typescript"


def test_python_chunking_and_deterministic_ids():
    code = (
        "import os\n\n"
        "def login_user(email, password):\n"
        "    return True\n\n"
        "class AuthService:\n"
        "    def verify(self):\n"
        "        return True\n"
    )
    chunks = chunk_source_file(
        repository_id="repo_123",
        file_path="backend/auth.py",
        language="python",
        source_code=code,
        commit_sha="abc1234",
    )
    symbol_names = [c.symbol_name for c in chunks]
    assert "module_header" in symbol_names
    assert "login_user" in symbol_names
    assert "AuthService" in symbol_names
    assert chunks[0].chunk_id == make_chunk_id("repo_123", "backend/auth.py", 0)


def test_vector_store_upsert_and_delete():
    store = InMemoryVectorStore()
    chunks = chunk_source_file(
        repository_id="repo_mem",
        file_path="index.js",
        language="javascript",
        source_code="export function greet() {\n  return 'hi';\n}\n",
        commit_sha="deadbeef",
    )
    assert len(chunks) >= 1
    dummy_vectors = [[0.1] * 384 for _ in chunks]
    inserted = store.upsert_chunks(chunks, dummy_vectors)
    assert inserted == len(chunks)

    store.delete_repository_chunks("repo_mem")
    assert store.scroll_chunks("repo_mem") == []
