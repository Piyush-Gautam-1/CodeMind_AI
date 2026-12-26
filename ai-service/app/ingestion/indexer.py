import asyncio
import time
import httpx
from app.db.repository_store import get_vector_store
from app.embeddings.embedding_service import get_embedding_service
from app.ingestion.chunker import CodeChunk, chunk_source_file
from app.ingestion.file_filter import detect_language, should_index_file
from app.ingestion.github_loader import fetch_branch_tree, fetch_file_content


async def index_github_repository(
    repository_id: str,
    full_name: str,
    default_branch: str,
    github_token: str | None = None,
) -> dict:
    started = time.perf_counter()
    embedding_service = get_embedding_service()
    vector_store = get_vector_store()

    async with httpx.AsyncClient(timeout=30.0) as client:
        commit_sha, entries = await fetch_branch_tree(
            client, full_name, default_branch, github_token
        )

        total_files = len(entries)
        eligible: list[tuple[str, str, int]] = []
        skipped_files = 0

        for entry in entries:
            allowed, _reason = should_index_file(entry.path, entry.size)
            if not allowed:
                skipped_files += 1
                continue
            language = detect_language(entry.path)
            if language:
                eligible.append((entry.path, language, entry.size))
            else:
                skipped_files += 1

        semaphore = asyncio.Semaphore(8)

        async def _load_and_chunk(path: str, language: str):
            async with semaphore:
                content = await fetch_file_content(
                    client, full_name, path, commit_sha, github_token
                )
            if content is None:
                return None
            return chunk_source_file(
                repository_id=repository_id,
                file_path=path,
                language=language,
                source_code=content,
                commit_sha=commit_sha,
            )

        results = await asyncio.gather(
            *[_load_and_chunk(path, lang) for path, lang, _ in eligible]
        )

    all_chunks: list[CodeChunk] = []
    indexed_files = 0
    file_tree: list[dict] = []

    for (path, language, size), file_chunks in zip(eligible, results, strict=True):
        if file_chunks is None:
            skipped_files += 1
            continue
        indexed_files += 1
        file_tree.append({"path": path, "language": language, "size": size})
        all_chunks.extend(file_chunks)

    if all_chunks:
        texts = [
            f"File: {c.file_path}\nSymbol: {c.symbol_name}\nLanguage: {c.language}\n\n{c.source_code}"
            for c in all_chunks
        ]
        vectors = embedding_service.embed_texts(texts)
        vector_store.upsert_repository_metadata(
            repository_id=repository_id,
            full_name=full_name,
            default_branch=default_branch,
            last_indexed_commit=commit_sha,
        )
        vector_store.upsert_chunks(all_chunks, vectors)

    duration_ms = int((time.perf_counter() - started) * 1000)
    return {
        "status": "completed",
        "commit_sha": commit_sha,
        "total_files": total_files,
        "indexed_files": indexed_files,
        "skipped_files": skipped_files,
        "total_chunks": len(all_chunks),
        "duration_ms": duration_ms,
        "file_tree": file_tree,
    }


async def sync_repository_changes(
    repository_id: str,
    full_name: str,
    commit_sha: str,
    added_files: list[str] | None = None,
    modified_files: list[str] | None = None,
    removed_files: list[str] | None = None,
    github_token: str | None = None,
    vector_store=None,
    embedding_service=None,
) -> dict:
    started = time.perf_counter()
    store = vector_store or get_vector_store()
    embedder = embedding_service or get_embedding_service()

    added = list(dict.fromkeys(added_files or []))
    modified = list(dict.fromkeys(modified_files or []))
    removed = list(dict.fromkeys(removed_files or []))

    # Remove chunks for deleted and modified files first so stale chunks never remain
    for path in removed + modified:
        store.delete_file_chunks(repository_id, path)

    files_to_fetch = []
    for path in added + modified:
        allowed, _reason = should_index_file(path)
        lang = detect_language(path)
        if allowed and lang:
            files_to_fetch.append((path, lang))

    new_chunks: list[CodeChunk] = []
    updated_files = 0

    if files_to_fetch:
        async with httpx.AsyncClient(timeout=30.0) as client:
            for path, lang in files_to_fetch:
                content = await fetch_file_content(
                    client, full_name, path, commit_sha, github_token
                )
                if content is None:
                    continue
                updated_files += 1
                new_chunks.extend(
                    chunk_source_file(
                        repository_id=repository_id,
                        file_path=path,
                        language=lang,
                        source_code=content,
                        commit_sha=commit_sha,
                    )
                )

    if new_chunks:
        texts = [
            f"File: {c.file_path}\nSymbol: {c.symbol_name}\nLanguage: {c.language}\n\n{c.source_code}"
            for c in new_chunks
        ]
        vectors = embedder.embed_texts(texts)
        store.upsert_repository_metadata(
            repository_id=repository_id,
            full_name=full_name,
            last_indexed_commit=commit_sha,
        )
        store.upsert_chunks(new_chunks, vectors)

    duration_ms = int((time.perf_counter() - started) * 1000)
    return {
        "status": "completed",
        "commit_sha": commit_sha,
        "updated_files": updated_files,
        "deleted_files": len(removed),
        "chunks_upserted": len(new_chunks),
        "duration_ms": duration_ms,
    }
